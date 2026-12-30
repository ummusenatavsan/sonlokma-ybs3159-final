-- Simülasyon satışları. Katalog eşlemesi yetkili sunucuya aittir.
create table sonlokma_private.package_product_keys (
  product uuid primary key references public.products,
  catalog_id text unique not null check(catalog_id ~ '^P[0-9]+$')
);
create table sonlokma_private.student_orders (
  id uuid primary key default gen_random_uuid(),
  number text unique not null default ('SL-'||upper(left(replace(gen_random_uuid()::text,'-',''),12))),
  student_id uuid not null references public.student_profiles(profile_id),
  business_id uuid not null references public.business_profiles(id),
  product_id uuid not null references public.products(id),
  inventory_id uuid not null references public.inventory(id),
  catalog_product text not null, catalog_shop text not null,
  package_name text not null, shop_name text not null,
  request_id uuid, claim_id uuid unique references sonlokma_private.donation_claims,
  quantity int not null check(quantity>0), unit_price_kurus int not null check(unit_price_kurus>=0),
  total_kurus bigint generated always as (quantity::bigint*unit_price_kurus) stored,
  booked_at timestamptz not null default clock_timestamp(), pickup_at timestamptz not null,
  pickup_code text not null unique check(pickup_code ~ '^[0-9]{6}$'),
  canceled_at timestamptz, canceled_by text check(canceled_by in ('student','business')),
  check((canceled_at is null)=(canceled_by is null)),
  check(canceled_at is null or (delivered_at is null and claim_id is null)),
  delivered_at timestamptz, failed int not null default 0, retry_at timestamptz,
  is_demo boolean not null default true check(is_demo),
  unique(student_id,request_id),
  check((claim_id is null) <> (request_id is null)),
  check(claim_id is null or (quantity=1 and unit_price_kurus=0))
);
create index student_orders_business on sonlokma_private.student_orders(business_id,booked_at desc);
create index student_orders_student on sonlokma_private.student_orders(student_id,booked_at desc);
-- Gerçek Gmail kuyruğundan ayrı, yalnızca yerel şablon kontrolü.
create table sonlokma_private.order_email_tests (
  order_id uuid primary key references sonlokma_private.student_orders,
  created_at timestamptz not null default clock_timestamp()
);
alter table sonlokma_private.student_orders enable row level security;
alter table sonlokma_private.order_email_tests enable row level security;
alter table sonlokma_private.package_product_keys enable row level security;
revoke all on sonlokma_private.student_orders,sonlokma_private.order_email_tests,
  sonlokma_private.package_product_keys from public,anon,authenticated,service_role;

create function sonlokma_private.new_pickup() returns trigger language plpgsql set search_path='' as $$
declare candidate text;
begin
  for attempt in 1..64 loop
    candidate:=lpad((('x'||left(replace(gen_random_uuid()::text,'-',''),8))::bit(32)::bigint % 1000000)::text,6,'0');
    perform pg_advisory_xact_lock(462,candidate::int);
    if not exists(select from sonlokma_private.student_orders where pickup_code=candidate) then
      new.pickup_code:=candidate;
      return new;
    end if;
  end loop;
  raise exception 'code_capacity';
end $$;
create trigger issue_pickup before insert on sonlokma_private.student_orders
  for each row execute function sonlokma_private.new_pickup();

create function sonlokma_private.queue_order_test() returns trigger language plpgsql set search_path='' as $$
begin
  insert into sonlokma_private.order_email_tests(order_id) values(new.id);
  return new;
end $$;
create trigger order_mail_test after insert on sonlokma_private.student_orders
  for each row when (new.claim_id is null) execute function sonlokma_private.queue_order_test();

-- Askıda pakette stok ve günlük hak REV-46.1 tarafından ayrılmıştır.
create function sonlokma_private.record_claim_order() returns trigger language plpgsql set search_path='' as $$
begin
  insert into sonlokma_private.student_orders(id,claim_id,student_id,business_id,product_id,inventory_id,
    catalog_product,catalog_shop,package_name,shop_name,quantity,unit_price_kurus,booked_at,pickup_at)
  select new.id,new.id,new.student_id,d.business_id,d.product_id,d.inventory_id,d.catalog_product,
    d.catalog_shop,p.name,b.name,1,0,new.claimed_at,d.pickup_at
  from sonlokma_private.donations d join public.products p on p.id=d.product_id
    join public.business_profiles b on b.id=d.business_id where d.id=new.donation_id;
  return new;
end $$;
create trigger claim_order after insert on sonlokma_private.donation_claims
  for each row execute function sonlokma_private.record_claim_order();
insert into sonlokma_private.student_orders(id,claim_id,student_id,business_id,product_id,inventory_id,
    catalog_product,catalog_shop,package_name,shop_name,quantity,unit_price_kurus,booked_at,pickup_at,delivered_at)
select c.id,c.id,c.student_id,d.business_id,d.product_id,d.inventory_id,d.catalog_product,d.catalog_shop,
    p.name,b.name,1,0,c.claimed_at,d.pickup_at,c.delivered_at
from sonlokma_private.donation_claims c join sonlokma_private.donations d on d.id=c.donation_id
join public.products p on p.id=d.product_id join public.business_profiles b on b.id=d.business_id;

create function public.student_checkout_v1(sku text, shop_key text, units integer, expected_price integer,
  pickup timestamptz, request_key uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); item record; existing sonlokma_private.student_orders%rowtype;
  booking uuid:=gen_random_uuid(); rights jsonb;
begin
  if not exists(select from public.student_profiles s join auth.users u on u.id=s.profile_id
    where s.profile_id=actor and s.verification_status='approved' and not u.is_anonymous)
    then return '{"status":"restricted"}'; end if;
  if units is null or units<1 or expected_price is null or pickup is null or not isfinite(pickup)
    or date_trunc('minute',pickup)<>pickup then return '{"status":"invalid"}'; end if;
  if request_key is not null then
    perform pg_advisory_xact_lock(hashtextextended(actor::text||request_key::text,462));
    select * into existing from sonlokma_private.student_orders where student_id=actor and request_id=request_key;
    if found then
      if (existing.catalog_product,existing.catalog_shop,existing.quantity,existing.unit_price_kurus,existing.pickup_at)
        is distinct from (sku,shop_key,units,expected_price,pickup) then return '{"status":"conflict"}'; end if;
      if existing.canceled_at is not null then return '{"status":"cancelled"}'; end if;
      return jsonb_build_object('status','created','id',existing.id);
    end if;
  end if;
  select i.id as slot,p.id,p.name,p.unit_price_kurus,b.name as shop,b.id as bid,i.pickup_ends_at
    into item from sonlokma_private.package_product_keys pk join public.products p on p.id=pk.product
    join public.business_profiles b on b.id=p.business_id join sonlokma_private.package_shop_keys k on k.shop=b.id
    join public.inventory i on i.product_id=p.id
    where pk.catalog_id=sku and k.catalog_id=shop_key and p.is_published and not p.is_demo
      and b.verification_status='approved' and not b.is_demo
      and pickup between i.pickup_starts_at and i.pickup_ends_at and i.stock_total-i.stock_reserved>=units
    order by i.pickup_ends_at,i.id limit 1 for update of i for share of p,b;
  if not found or pickup<clock_timestamp() then return '{"status":"unavailable"}'; end if;
  if item.unit_price_kurus<>expected_price then return '{"status":"price"}'; end if;
  if request_key is null then
    rights:=public.package_rights_v1();
    if rights is null or units>least((rights->>'perOrder')::int,(rights->>'day')::int,(rights->>'week')::int,
      (rights->>'perShop')::int-coalesce((rights->'shops'->>item.bid::text)::int,0))
      then return '{"status":"limit"}'; end if;
    return jsonb_build_object('status','ready','totalKurus',units::bigint*item.unit_price_kurus);
  end if;
  perform sonlokma_private.apply_package_order(actor,booking,item.bid,units,'purchase');
  update public.inventory set stock_reserved=stock_reserved+units where id=item.slot and stock_total-stock_reserved>=units;
  if not found or pickup<clock_timestamp() then raise exception 'unavailable'; end if;
  insert into sonlokma_private.student_orders(id,student_id,business_id,product_id,inventory_id,catalog_product,
    catalog_shop,package_name,shop_name,request_id,quantity,unit_price_kurus,pickup_at)
    values(booking,actor,item.bid,item.id,item.slot,sku,shop_key,item.name,item.shop,request_key,units,item.unit_price_kurus,pickup);
  return jsonb_build_object('status','created','id',booking);
exception when raise_exception then
  if sqlerrm in ('order_limit','week_limit','day_limit','shop_limit','unavailable') then
    return jsonb_build_object('status',sqlerrm); end if;
  raise;
end $$;

create function public.my_orders_v1(selection uuid default null) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
   'id',o.id,'number',o.number,'productId',o.catalog_product,'catalogBusinessId',o.catalog_shop,
   'studentView',o.student_id=auth.uid(),
   'businessId',o.business_id,'business',o.shop_name,'packageName',o.package_name,
   'type',case when o.claim_id is null then 'paket-ayirt' else 'askida-paket' end,
   'quantity',o.quantity,'totalKurus',o.total_kurus,'orderedAt',o.booked_at,'pickupAt',o.pickup_at,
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

create function public.deliver_order_v1(selection uuid, entered_code text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o sonlokma_private.student_orders%rowtype; stamp timestamptz;
begin
  select r.* into o from sonlokma_private.student_orders r
  join public.business_profiles b on b.id=r.business_id join auth.users u on u.id=b.owner_id
  where r.id=selection and b.owner_id=auth.uid() and not u.is_anonymous
    and b.verification_status='approved' and not b.is_demo for update of r for share of b;
  if not found then return '{"status":"restricted"}'; end if;
  if o.canceled_at is not null then return '{"status":"cancelled"}'; end if;
  if o.delivered_at is not null then return '{"status":"used"}'; end if;
  stamp:=clock_timestamp();
  if o.retry_at>stamp then return '{"status":"limited"}'; end if;
  if entered_code is distinct from o.pickup_code then
    update sonlokma_private.student_orders set failed=(failed+1)%5,
      retry_at=case when failed=4 then stamp+interval '5 minutes' end where id=o.id;
    return jsonb_build_object('status',case when o.failed=4 then 'limited' else 'wrong' end);
  end if;
  update sonlokma_private.student_orders set delivered_at=stamp where id=o.id;
  if o.claim_id is not null then
    update sonlokma_private.donation_claims set delivered_at=stamp,status='delivered'
      where id=o.claim_id and status='reserved';
    if not found then raise exception 'claim_state'; end if;
  end if;
  return '{"status":"picked_up"}';
end $$;
revoke all on function public.student_checkout_v1(text,text,int,int,timestamptz,uuid),
  public.my_orders_v1(uuid),public.deliver_order_v1(uuid,text) from public,anon,service_role;
grant execute on function public.student_checkout_v1(text,text,int,int,timestamptz,uuid),
  public.my_orders_v1(uuid),public.deliver_order_v1(uuid,text) to authenticated;

create view sonlokma_private.student_purchase_rfm as
 select student_id,is_demo,max(booked_at) last_purchase_at,count(*) frequency,sum(total_kurus) monetary_kurus
 from sonlokma_private.student_orders where claim_id is null and delivered_at is not null group by student_id,is_demo;
create view sonlokma_private.order_performance as
 select business_id,is_demo,claim_id is not null as sponsored,booked_at,delivered_at,canceled_at,quantity,
 case when delivered_at is null then 0 else quantity end as rescued_packages,total_kurus
 from sonlokma_private.student_orders;
revoke all on sonlokma_private.student_purchase_rfm,sonlokma_private.order_performance from public,anon,authenticated,service_role;

-- Ortak CRM sipariş biçimi. Askıda Paket öğrenci satın alma verisine aktarılmaz.
create view sonlokma_private.purchase_records as
select id,is_demo,catalog_shop as "businessId",student_id as "studentId",'paket-ayirt'::text as type,
  canceled_at as "canceledAt", canceled_by as "canceledBy",
  case when canceled_at is not null then 'cancelled' when delivered_at is null then 'active' else 'picked_up' end as status,
  booked_at as "bookedAt",pickup_at as "pickupAt",delivered_at as "deliveredAt",
  jsonb_build_array(jsonb_build_object('id',id,'businessId',catalog_shop,'productId',catalog_product,
    'quantity',quantity,'unitPriceAtBookingKurus',unit_price_kurus)) as items
from sonlokma_private.student_orders where claim_id is null;

create view sonlokma_private.order_test_messages as
select o.id,o.number,o.catalog_shop as "businessId",o.catalog_product as "productId",o.package_name as "packageName",
  o.quantity,o.total_kurus as "totalKurus",o.pickup_at as "pickupAt",o.pickup_code as "pickupCode",
  o.is_demo,coalesce(nullif(p.display_name,''),'Öğrenci') as name
from sonlokma_private.order_email_tests e join sonlokma_private.student_orders o on o.id=e.order_id
join public.profiles p on p.id=o.student_id
where o.claim_id is null and o.delivered_at is null and o.canceled_at is null and o.is_demo;
revoke all on sonlokma_private.order_test_messages,sonlokma_private.purchase_records from public,anon,authenticated,service_role;

-- Vitrin yalnızca satın alınabilir katalog eşleşmelerini görür.
create function public.available_packages_v1() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_object_agg(pk.catalog_id,k.catalog_id),'{}'::jsonb)
  from sonlokma_private.package_product_keys pk
  join public.products p on p.id=pk.product
  join sonlokma_private.package_shop_keys k on k.shop=p.business_id
  where p.is_published and not p.is_demo and sonlokma_private.is_approved_business(p.business_id)
    and exists(select from public.inventory i where i.product_id=p.id
      and i.pickup_ends_at>=statement_timestamp() and i.stock_total>i.stock_reserved)
$$;

create function public.shop_packages_v1(shop uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('name',p.name,'remaining',a.remaining,
     'published',p.is_published) order by p.name,p.id),'[]'::jsonb)
  from public.products p join public.business_profiles b on b.id=p.business_id
  cross join lateral (
    select sum(i.stock_total-i.stock_reserved) remaining from public.inventory i
    where i.product_id=p.id and i.pickup_ends_at>=statement_timestamp()
  ) a
  where b.id=shop and b.owner_id=auth.uid() and not p.is_demo and not b.is_demo
    and b.verification_status='approved'
$$;
revoke all on function public.available_packages_v1(),public.shop_packages_v1(uuid) from public,anon,authenticated;
grant execute on function public.available_packages_v1() to anon,authenticated;
grant execute on function public.shop_packages_v1(uuid) to authenticated;

-- Yalnızca yetkili sunucunun onayladığı iptal. İstek oluşturmak iptal sayılmaz.
create function public.cancel_order_v1(selection uuid, canceled_by_role text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o sonlokma_private.student_orders%rowtype; slot record; restored integer:=0;
begin
  select * into o from sonlokma_private.student_orders where id=selection for update;
  if not found or o.claim_id is not null or o.delivered_at is not null
    or canceled_by_role is null or canceled_by_role not in ('student','business')
    then return '{"status":"invalid"}'; end if;
  if o.canceled_at is not null then return '{"status":"cancelled","restored":0}'; end if;
  -- Aynı kilit sırası: önce satış aralığı, ardından öğrenci hakkı.
  select i.pickup_ends_at,p.is_published and not p.is_demo and not b.is_demo
    and b.verification_status='approved' as saleable into strict slot
    from public.inventory i join public.products p on p.id=i.product_id
    join public.business_profiles b on b.id=p.business_id
    where i.id=o.inventory_id and p.id=o.product_id and b.id=o.business_id
    for update of i for share of p,b;
  perform sonlokma_private.apply_package_order(o.student_id,o.id,o.business_id,o.quantity,'cancel');
  if slot.saleable and slot.pickup_ends_at>=clock_timestamp() then
    update public.inventory set stock_reserved=stock_reserved-o.quantity where id=o.inventory_id;
    restored:=o.quantity;
  end if;
  update sonlokma_private.student_orders set canceled_at=clock_timestamp(),canceled_by=canceled_by_role where id=o.id;
  return jsonb_build_object('status','cancelled','restored',restored);
end $$;
revoke all on function public.cancel_order_v1(uuid,text) from public,anon,authenticated;
grant execute on function public.cancel_order_v1(uuid,text) to service_role;
