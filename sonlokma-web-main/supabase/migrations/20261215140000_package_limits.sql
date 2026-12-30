-- Tek yapılandırma. Bağışlar tüketim kaydı oluşturmaz.
create table sonlokma_private.package_policy (
  singleton boolean primary key default true check(singleton),
  per_order integer not null check(per_order > 0),
  per_shop integer not null check(per_shop > 0),
  per_day integer not null check(per_day > 0),
  per_week integer not null check(per_week > 0),
  per_claim_day integer not null check(per_claim_day > 0)
);
insert into sonlokma_private.package_policy values(true,2,2,3,15,1);

-- Katalog ile eşleme yalnızca yetkili sunucu tarafından yapılır.
create table sonlokma_private.package_shop_keys (
  shop uuid primary key references public.business_profiles(id),
  catalog_id text unique not null check(catalog_id ~ '^B[0-9]+$')
);
create table sonlokma_private.package_locks (
  student uuid primary key references public.student_profiles(profile_id) on delete cascade,
  revision bigint not null default 1
);
create table sonlokma_private.package_usage (
  order_id uuid primary key,
  student uuid not null references public.student_profiles(profile_id),
  shop uuid not null references public.business_profiles(id),
  units integer not null check(units>0),
  kind text not null check(kind in ('purchase','claim')),
  booked_at timestamptz not null,
  canceled_at timestamptz
);
create index package_usage_period on sonlokma_private.package_usage(student,booked_at)
  where canceled_at is null;
alter table sonlokma_private.package_policy enable row level security;
alter table sonlokma_private.package_usage enable row level security;
alter table sonlokma_private.package_locks enable row level security;
alter table sonlokma_private.package_shop_keys enable row level security;
revoke all on sonlokma_private.package_policy, sonlokma_private.package_usage,
  sonlokma_private.package_locks, sonlokma_private.package_shop_keys from public,anon,authenticated,service_role;

create function sonlokma_private.package_balance(actor uuid, instant timestamptz)
returns jsonb language sql stable set search_path='' as $$
  with period as (
    select date_trunc('day', instant at time zone 'Europe/Istanbul') as d,
           date_trunc('week', instant at time zone 'Europe/Istanbul') as w
  ), totals as (
    select u.shop, sum(u.units) as weekly,
      sum(u.units) filter(where u.booked_at >= (p.d at time zone 'Europe/Istanbul')) as daily,
      sum(u.units) filter(where u.kind='claim' and u.booked_at >= (p.d at time zone 'Europe/Istanbul')) as claims
    from sonlokma_private.package_usage u cross join period p
    where u.student=actor and u.canceled_at is null
      and u.booked_at >= (p.w at time zone 'Europe/Istanbul')
      and u.booked_at < ((p.w + interval '7 days') at time zone 'Europe/Istanbul')
      and u.booked_at <= instant
    group by u.shop
  ), usage as (
    select coalesce(sum(t.weekly),0) as weekly,coalesce(sum(t.daily),0) as daily,
      coalesce(sum(t.claims),0) as claims,
      coalesce(jsonb_object_agg(t.shop,t.daily) filter(where t.daily>0),'{}') as shops,
      coalesce(jsonb_object_agg(k.catalog_id,t.daily) filter(where k.catalog_id is not null and t.daily>0),'{}') as catalog
    from totals t left join sonlokma_private.package_shop_keys k on k.shop=t.shop
  )
  select jsonb_build_object('personal',actor is not null,'perOrder',c.per_order,'perShop',c.per_shop,
    'dailyLimit',c.per_day,'weeklyLimit',c.per_week,'day',greatest(0,c.per_day-u.daily),
    'week',greatest(0,c.per_week-u.weekly),'claims',greatest(0,c.per_claim_day-u.claims),
    'shops',u.shops,'catalog',u.catalog,
    'resetAt',(p.d+interval '1 day') at time zone 'Europe/Istanbul')
  from sonlokma_private.package_policy c cross join usage u cross join period p
$$;

create function public.package_rights_v1() returns jsonb
language sql stable security definer set search_path='' as $$
  select sonlokma_private.package_balance(
    (select profile_id from public.student_profiles where profile_id=auth.uid()),statement_timestamp())
$$;

-- REV-46: sipariş satırlarının toplamını aynı işlemde, güvenilir sunucu kodundan ilet.
-- Öğrenci kilidinden sonra ayrı sorguyla bakiye okunur. Daha yüksek izolasyonda
-- çakışan eski anlık görüntü kilit satırı güncellemesi ile reddedilir.
create function sonlokma_private.apply_package_order(
  actor uuid, booking uuid, business uuid, amount integer, operation text
) returns void language plpgsql volatile set search_path='' as $$
declare
  balance jsonb;
  existing sonlokma_private.package_usage%rowtype;
  instant timestamptz;
begin
  if operation='donation' then return; end if;
  if actor is null or booking is null or business is null or amount is null or amount<1
      or operation is null or operation not in ('purchase','claim','cancel') then
    raise exception 'invalid_package_order';
  end if;
  insert into sonlokma_private.package_locks as l(student) values(actor)
    on conflict(student) do update set revision=l.revision+1;
  instant := clock_timestamp();
  select * into existing from sonlokma_private.package_usage where order_id=booking;
  if found then
    if existing.student<>actor or existing.shop<>business or existing.units<>amount then
      raise exception 'package_order_conflict';
    end if;
    if operation='cancel' then
      update sonlokma_private.package_usage set canceled_at=instant where order_id=booking and canceled_at is null;
    elsif existing.kind<>operation or existing.canceled_at is not null then
      raise exception 'package_order_conflict';
    end if;
    return;
  end if;
  if operation='cancel' then raise exception 'unknown_package_order'; end if;
  balance := sonlokma_private.package_balance(actor,instant);
  if balance is null then raise exception 'missing_package_policy'; end if;
  if amount>(balance->>'perOrder')::int then raise exception 'order_limit'; end if;
  if amount>(balance->>'week')::int then raise exception 'week_limit'; end if;
  if amount>(balance->>'day')::int then raise exception 'day_limit'; end if;
  if operation='claim' and amount>(balance->>'claims')::int then raise exception 'claim_limit'; end if;
  if amount>(balance->>'perShop')::int-coalesce((balance->'shops'->>business::text)::int,0) then
    raise exception 'shop_limit';
  end if;
  insert into sonlokma_private.package_usage values(booking,actor,business,amount,operation,instant,null);
end;
$$;
revoke all on function sonlokma_private.package_balance(uuid,timestamptz),
  sonlokma_private.apply_package_order(uuid,uuid,uuid,integer,text) from public,anon,authenticated,service_role;
revoke all on function public.package_rights_v1() from public;
grant execute on function public.package_rights_v1() to anon,authenticated;
