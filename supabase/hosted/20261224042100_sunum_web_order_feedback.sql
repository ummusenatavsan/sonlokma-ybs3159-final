begin;

-- Prototype only. Keep the existing mail form and review source intact.
create table crm_private.web_reservation_support (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references sonlokma_private.student_orders(id),
  staff_id uuid not null references crm_private.staff_profiles(id),
  category text not null check(category in ('reservation_question','late_pickup','missing_item')),
  created_at timestamptz not null default statement_timestamp()
);
alter table crm_private.web_reservation_support enable row level security;
revoke all on crm_private.web_reservation_support from public,anon,authenticated;

create function public.sonlokma_prototype_order_feedback(p_order uuid,p_action text,p_value text default null) returns jsonb
language plpgsql security definer set search_path=''
as $$
declare booking sonlokma_private.student_orders%rowtype; assignee uuid; signal uuid;
begin
  select o.* into booking
  from sonlokma_private.student_orders o
  join sonlokma_private.donation_test_students t on t.student_id=o.student_id
  join sonlokma_private.donation_test_slots s on s.inventory_id=o.inventory_id and s.catalog_product=o.catalog_product
  join sonlokma_private.package_shop_keys b on b.shop=o.business_id and b.catalog_id=o.catalog_shop
  join sonlokma_private.package_product_keys p on p.product=o.product_id and p.catalog_id=o.catalog_product
  join public.products product on product.id=o.product_id and product.business_id=o.business_id
  join auth.users u on u.id=o.student_id and not u.is_anonymous and u.deleted_at is null
  where o.id=p_order and o.student_id=auth.uid();
  if not found then raise exception using errcode='42501',message='Access denied'; end if;
  signal:=md5('sonlokma-web-prototype-review:'||booking.id::text)::uuid;
  if p_action='status' then
    return jsonb_build_object('status','ready','supportSent',exists(select 1 from crm_private.web_reservation_support where order_id=booking.id),
      'reviewSent',exists(select 1 from sonlokma_private.review_signals where business_id=booking.business_id and review_id=signal),
      'reviewEligible',booking.delivered_at is not null and booking.canceled_at is null);
  elsif p_action='support' and p_value in ('reservation_question','late_pickup','missing_item') then
    select id into assignee from crm_private.staff_profiles where active and upper(role_code)='SUPPORT'
      and (select count(*) from crm_private.staff_profiles where active and upper(role_code)='SUPPORT')=1;
    if assignee is null then raise exception using errcode='55000',message='Support queue unavailable'; end if;
    insert into crm_private.web_reservation_support(order_id,staff_id,category)
      values(booking.id,assignee,p_value) on conflict(order_id) do nothing;
    if found then return '{"status":"created"}'::jsonb; end if;
    return '{"status":"exists"}'::jsonb;
  elsif p_action='review' and p_value in ('positive','neutral','negative') and booking.delivered_at is not null
    and booking.canceled_at is null then
    if public.record_review_signal_v1(booking.business_id,signal,statement_timestamp(),1,true,p_value,'{}'::jsonb) then
      return '{"status":"created"}'::jsonb;
    end if;
    return '{"status":"exists"}'::jsonb;
  end if;
  raise exception using errcode='22023',message='Unsupported feedback';
end $$;

create function public.sonlokma_sunum_web_feedback() returns jsonb
language plpgsql stable security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); role_name text:=public.sonlokma_sunum_staff()->>'role'; cases jsonb; reviews jsonb:='[]';
begin
  if role_name is null or role_name not in ('ADMIN','SUPPORT') then
    raise exception using errcode='42501',message='Access denied';
  end if;
  select coalesce(jsonb_agg(to_jsonb(x)),'[]') into cases from (
    select c.id,c.order_id as reservation_id,c.staff_id,c.category,c.created_at as opened_at,
      o.booked_at,o.delivered_at,o.canceled_at,
      case when o.claim_id is null then 'standard' else 'suspended' end as kind
    from crm_private.web_reservation_support c
    join sonlokma_private.student_orders o on o.id=c.order_id
    join sonlokma_private.donation_test_students t on t.student_id=o.student_id
    join sonlokma_private.donation_test_slots s on s.inventory_id=o.inventory_id and s.catalog_product=o.catalog_product
    where role_name='ADMIN' or c.staff_id=actor
    order by c.id limit 1001
  ) x;
  if role_name='ADMIN' then
    select coalesce(jsonb_agg(to_jsonb(x)),'[]') into reviews from (
      select r.review_id as id,b.catalog_id as shop_code,r.sentiment,r.occurred_at
      from sonlokma_private.student_orders o
      join sonlokma_private.donation_test_students t on t.student_id=o.student_id
      join sonlokma_private.donation_test_slots s on s.inventory_id=o.inventory_id and s.catalog_product=o.catalog_product
      join sonlokma_private.package_shop_keys b on b.shop=o.business_id and b.catalog_id=o.catalog_shop
      join sonlokma_private.review_signals r on r.business_id=o.business_id and r.permitted
        and r.review_id=md5('sonlokma-web-prototype-review:'||o.id::text)::uuid
      order by r.review_id limit 1001
    ) x;
  end if;
  if greatest(jsonb_array_length(cases),jsonb_array_length(reviews))>1000 then
    raise exception using errcode='54000',message='Presentation limit exceeded';
  end if;
  return jsonb_build_object('cases',cases,'reviews',reviews);
end $$;

revoke all on function public.sonlokma_prototype_order_feedback(uuid,text,text),public.sonlokma_sunum_web_feedback()
 from public,anon,authenticated;
grant execute on function public.sonlokma_prototype_order_feedback(uuid,text,text),public.sonlokma_sunum_web_feedback() to authenticated;

commit;
