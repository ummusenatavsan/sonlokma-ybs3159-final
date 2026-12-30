
begin;
-- Hosted candidate only. Never apply the parallel local CRM migrations with this file.
create table crm_private.sonlokma_crm_history (
  fingerprint text primary key check (fingerprint='de006dda112561b6e699d768eeac90118aea0a59e81aa66414da945366937d49'),
  tables jsonb not null check(jsonb_typeof(tables)='object'),
  imported_at timestamptz not null default clock_timestamp()
);
alter table crm_private.sonlokma_crm_history enable row level security;
revoke all on crm_private.sonlokma_crm_history from public,anon,authenticated;

create function public.sonlokma_sunum_staff() returns jsonb
language sql stable security definer set search_path=''
as $$
  select jsonb_build_object('id',s.id,'role',upper(s.role_code),'revision',s.revised_at)
  from crm_private.staff_profiles s
  where s.id=auth.uid() and s.active and upper(s.role_code) in ('ADMIN','MARKETING','SUPPORT')
$$;

create function public.sonlokma_sunum_snapshot() returns jsonb
language plpgsql stable security definer set search_path=''
as $$
declare history jsonb; orders jsonb; result jsonb; cutoff timestamptz:=statement_timestamp();
begin
  -- Canonical membership, independent of any presentation-role selector.
  if (public.sonlokma_sunum_staff()->>'role') is distinct from 'ADMIN' then
    raise exception using errcode='42501',message='Access denied';
  end if;
  select tables into history from crm_private.sonlokma_crm_history;
  if history is null then raise exception using errcode='55000',message='Historical archive not installed'; end if;
  select coalesce(jsonb_agg(to_jsonb(o)),'[]'::jsonb) into orders
  from (
    select o.id,md5('sonlokma-sunum-student:'||o.student_id::text)::uuid as student_id,
      b.catalog_id as shop_code,p.catalog_id as product_code,s.created_at as student_created_at,
      o.booked_at,o.pickup_at,o.delivered_at,o.canceled_at,o.quantity,o.claim_id is not null as suspended
    from sonlokma_private.student_orders o
    left join sonlokma_private.package_shop_keys b on b.shop=o.business_id and b.catalog_id=o.catalog_shop
    left join sonlokma_private.package_product_keys p on p.product=o.product_id and p.catalog_id=o.catalog_product
    join public.products product on product.id=o.product_id and product.business_id=o.business_id
    join public.business_profiles business on business.id=o.business_id
    join public.student_profiles s on s.profile_id=o.student_id
    where o.is_demo and product.is_demo and business.is_demo and o.booked_at<cutoff
    order by o.id limit 1001
  ) o;
  if jsonb_array_length(orders)>1000 then raise exception using errcode='54000',message='Presentation limit exceeded'; end if;
  result:=jsonb_build_object('asOf',cutoff,'tables',history,'orders',orders);
  return result;
end $$;

revoke all on function public.sonlokma_sunum_staff(),public.sonlokma_sunum_snapshot() from public,anon,authenticated;
grant execute on function public.sonlokma_sunum_staff(),public.sonlokma_sunum_snapshot() to authenticated;
commit;
