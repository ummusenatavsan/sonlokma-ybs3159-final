begin;

-- Only read test identities and the existing website records. No web operation is invoked.
create or replace function public.sonlokma_sunum_snapshot() returns jsonb
language plpgsql stable security definer set search_path=''
as $$
declare history jsonb; students jsonb; orders jsonb; gifts jsonb; claims jsonb; cutoff timestamptz:=statement_timestamp();
begin
  if (public.sonlokma_sunum_staff()->>'role') is distinct from 'ADMIN' then
    raise exception using errcode='42501',message='Access denied';
  end if;
  select tables into strict history from crm_private.sonlokma_crm_history;
  select coalesce(jsonb_agg(to_jsonb(x)),'[]') into students from (
    select md5('sonlokma-sunum-student:'||s.profile_id::text)::uuid as id,
      s.created_at,s.verification_status::text verification_status,
      case when r.student_status='pending' then r.created_at else r.reviewed_at end as verification_at
    from sonlokma_private.donation_test_students t join public.student_profiles s on s.profile_id=t.student_id
    join auth.users u on u.id=s.profile_id and not u.is_anonymous and u.deleted_at is null
    left join lateral (
      select student_status,created_at,reviewed_at from public.verification_requests
      where student_id=s.profile_id and student_status=s.verification_status
      order by coalesce(reviewed_at,created_at) desc,id limit 1
    ) r on true
    where s.created_at<cutoff
    order by s.profile_id limit 1001
  ) x;

  select coalesce(jsonb_agg(to_jsonb(x)),'[]') into orders from (
    select o.id,md5('sonlokma-sunum-student:'||o.student_id::text)::uuid as student_id,
      b.catalog_id as shop_code,p.catalog_id as product_code,s.created_at as student_created_at,
      o.booked_at,o.pickup_at,o.delivered_at,o.canceled_at,o.quantity,o.claim_id is not null as suspended,
      o.claim_id,case when test.student_id is not null then o.unit_price_kurus end as quoted_unit_kurus,
      case when test.student_id is not null then o.net_kurus end as quoted_total_kurus
    from sonlokma_private.student_orders o
    left join sonlokma_private.package_shop_keys b on b.shop=o.business_id and b.catalog_id=o.catalog_shop
    left join sonlokma_private.package_product_keys p on p.product=o.product_id and p.catalog_id=o.catalog_product
    left join sonlokma_private.donation_test_students test on test.student_id=o.student_id
    join public.products product on product.id=o.product_id and product.business_id=o.business_id
    join public.business_profiles business on business.id=o.business_id
    join public.student_profiles s on s.profile_id=o.student_id
    where o.booked_at<cutoff and (
      (o.is_demo and product.is_demo and business.is_demo)
      or (test.student_id is not null and b.catalog_id is not null and p.catalog_id is not null
        and exists(select 1 from sonlokma_private.donation_test_slots slot
          where slot.inventory_id=o.inventory_id and slot.catalog_product=o.catalog_product)))
    order by o.id limit 1001
  ) x;

  select coalesce(jsonb_agg(to_jsonb(x)),'[]') into gifts from (
    select g.id,md5('sonlokma-sunum-donor:'||g.donor_id::text)::uuid as donor_id,d.verified_at,
      b.catalog_id as shop_code,p.catalog_id as product_code,g.quantity,g.total_kurus as simulated_kurus,
      g.booked_at,g.pickup_at,least(i.pickup_ends_at,g.pickup_at) as closes_at,
      (date_trunc('minute',least(i.pickup_ends_at,g.pickup_at))>cutoff and
        sonlokma_private.is_approved_business(g.business_id)) as available,
      coalesce((select jsonb_agg(c.unit_no order by c.unit_no) from sonlokma_private.donation_claims c
        where c.donation_id=g.id and c.claimed_at<cutoff),'[]'::jsonb) occupied_units
    from sonlokma_private.donations g join sonlokma_private.donors d on d.id=g.donor_id and d.is_demo
    join sonlokma_private.donation_test_slots slot on slot.inventory_id=g.inventory_id and slot.catalog_product=g.catalog_product
    join sonlokma_private.package_shop_keys b on b.shop=g.business_id and b.catalog_id=g.catalog_shop
    join sonlokma_private.package_product_keys p on p.product=g.product_id and p.catalog_id=g.catalog_product
    join public.products product on product.id=g.product_id and product.business_id=g.business_id
    join public.inventory i on i.id=g.inventory_id
    where g.is_demo and g.status='simulated' and g.booked_at<cutoff
    order by g.id limit 1001
  ) x;

  select coalesce(jsonb_agg(to_jsonb(x)),'[]') into claims from (
    select c.id,c.donation_id,c.unit_no,
      md5('sonlokma-sunum-student:'||c.student_id::text)::uuid as student_id,
      c.claimed_at,c.pickup_at,c.delivered_at
    from sonlokma_private.donation_claims c
    join jsonb_to_recordset(gifts) g(id uuid) on g.id=c.donation_id
    join sonlokma_private.donation_test_students t on t.student_id=c.student_id
    where c.claimed_at<cutoff
    order by c.id limit 1001
  ) x;
  if greatest(jsonb_array_length(students),jsonb_array_length(orders),jsonb_array_length(gifts),jsonb_array_length(claims))>1000
    then raise exception using errcode='54000',message='Presentation limit exceeded'; end if;
  return jsonb_build_object('asOf',cutoff,'tables',history,'orders',orders,'webStudents',students,
    'webGifts',gifts,'webClaims',claims);
end $$;

-- Refuse to overwrite a website RPC changed since the reviewed backup.
do $guard$
begin
  if (select replace(prosrc,chr(13),'') from pg_proc
      where oid=to_regprocedure('public.student_donation_v1(uuid,timestamp with time zone)'))
    is distinct from $previous$
declare actor uuid:=auth.uid(); d sonlokma_private.donations%rowtype;
  allocation uuid:=gen_random_uuid(); n int;
begin
 if not exists(select 1 from public.student_profiles s join auth.users u on u.id=s.profile_id
   join sonlokma_private.student_rewards r on r.student=s.profile_id
   join sonlokma_private.reward_levels l on l.tier=r.tier and l.badge in ('dayanisma-dostu','sonlokma-elcisi')
   where s.profile_id=actor and not u.is_anonymous and u.email_confirmed_at is not null) then
   return '{"status":"restricted"}'; end if;
 if selection is null then
   return jsonb_build_object('status','list','items',coalesce((select jsonb_agg(jsonb_build_object(
     'id',x.id,'productId',x.catalog_product,'startsAt',i.pickup_starts_at,'endsAt',least(i.pickup_ends_at,x.pickup_at)) order by x.pickup_at)
     from sonlokma_private.donations x join public.inventory i on i.id=x.inventory_id
      where date_trunc('minute',least(i.pickup_ends_at,x.pickup_at))>clock_timestamp()
      and x.quantity>(select count(*) from sonlokma_private.donation_claims where donation_id=x.id)
      and sonlokma_private.is_approved_business(x.business_id)),'[]'::jsonb));
 end if;
 select * into d from sonlokma_private.donations where id=selection for update;
 if not found or d.pickup_at<=clock_timestamp() or not sonlokma_private.is_approved_business(d.business_id)
   then return '{"status":"unavailable"}'; end if;
 select count(*)+1 into n from sonlokma_private.donation_claims where donation_id=d.id;
 if n>d.quantity then return '{"status":"unavailable"}'; end if;
 if pickup is null or pickup<>date_trunc('minute',pickup) or pickup<=clock_timestamp()
    or pickup>d.pickup_at or not exists(select from public.inventory i where i.id=d.inventory_id
      and pickup between i.pickup_starts_at and i.pickup_ends_at)
   then return '{"status":"pickup"}'; end if;
 perform sonlokma_private.apply_package_order(actor,allocation,d.business_id,1,'claim');
 insert into sonlokma_private.donation_claims(id,donation_id,unit_no,student_id,pickup_at) values(allocation,d.id,n,actor,pickup);
 return jsonb_build_object('status','reserved','claimId',allocation);
exception when raise_exception then
 if sqlerrm in ('day_limit','week_limit','shop_limit','claim_limit','order_limit') then
   return jsonb_build_object('status',sqlerrm); end if;
 raise;
end $previous$ then
    raise exception 'Website askida RPC differs from reviewed backup';
  end if;
end $guard$;

CREATE OR REPLACE FUNCTION public.student_donation_v1(selection uuid DEFAULT NULL::uuid, pickup timestamp with time zone DEFAULT NULL::timestamp with time zone) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare actor uuid:=auth.uid(); d sonlokma_private.donations%rowtype;
  allocation uuid:=gen_random_uuid(); n int;
begin
 if not exists(select 1 from public.student_profiles s join auth.users u on u.id=s.profile_id
   join sonlokma_private.student_rewards r on r.student=s.profile_id
   join sonlokma_private.reward_levels l on l.tier=r.tier and l.badge in ('dayanisma-dostu','sonlokma-elcisi')
   where s.profile_id=actor and s.verification_status='approved'
     and not u.is_anonymous and u.email_confirmed_at is not null) then
   return '{"status":"restricted"}'; end if;
 if selection is null then
   return jsonb_build_object('status','list','items',coalesce((select jsonb_agg(jsonb_build_object(
     'id',x.id,'productId',x.catalog_product,'priceKurus',0,'startsAt',i.pickup_starts_at,'endsAt',least(i.pickup_ends_at,x.pickup_at)) order by x.pickup_at)
     from sonlokma_private.donations x join public.inventory i on i.id=x.inventory_id
      where date_trunc('minute',least(i.pickup_ends_at,x.pickup_at))>clock_timestamp()
      and x.quantity>(select count(*) from sonlokma_private.donation_claims where donation_id=x.id)
      and sonlokma_private.is_approved_business(x.business_id)),'[]'::jsonb));
 end if;
 select * into d from sonlokma_private.donations where id=selection for update;
 if not found or d.pickup_at<=clock_timestamp() or not sonlokma_private.is_approved_business(d.business_id)
   then return '{"status":"unavailable"}'; end if;
 select count(*)+1 into n from sonlokma_private.donation_claims where donation_id=d.id;
 if n>d.quantity then return '{"status":"unavailable"}'; end if;
 if pickup is null or pickup<>date_trunc('minute',pickup) or pickup<=clock_timestamp()
    or pickup>d.pickup_at or not exists(select from public.inventory i where i.id=d.inventory_id
      and pickup between i.pickup_starts_at and i.pickup_ends_at)
   then return '{"status":"pickup"}'; end if;
 perform sonlokma_private.apply_package_order(actor,allocation,d.business_id,1,'claim');
 insert into sonlokma_private.donation_claims(id,donation_id,unit_no,student_id,pickup_at) values(allocation,d.id,n,actor,pickup);
 return jsonb_build_object('status','reserved','claimId',allocation);
exception when raise_exception then
 if sqlerrm in ('day_limit','week_limit','shop_limit','claim_limit','order_limit') then
   return jsonb_build_object('status',sqlerrm); end if;
 raise;
end $$;

create function public.sonlokma_sunum_marketing_web_month() returns jsonb
language plpgsql stable security definer set search_path=''
as $$
declare stop_at timestamptz:=date_trunc('month',statement_timestamp(),'Europe/Istanbul');
  start_at timestamptz:=((stop_at at time zone 'Europe/Istanbul')-interval '1 month') at time zone 'Europe/Istanbul';
  people int; bookings int; done int;
begin
  if (public.sonlokma_sunum_staff()->>'role') is distinct from 'MARKETING' then
    raise exception using errcode='42501',message='Access denied';
  end if;
  with cohort as (
    select o.student_id,
      o.delivered_at is not null and o.delivered_at<stop_at and o.canceled_at is null as delivered
    from sonlokma_private.student_orders o
    join sonlokma_private.donation_test_students t on t.student_id=o.student_id
    join sonlokma_private.donation_test_slots slot on slot.inventory_id=o.inventory_id and slot.catalog_product=o.catalog_product
    join sonlokma_private.package_shop_keys b on b.shop=o.business_id and b.catalog_id=o.catalog_shop
    join sonlokma_private.package_product_keys p on p.product=o.product_id and p.catalog_id=o.catalog_product
    join public.products product on product.id=o.product_id and product.business_id=o.business_id
    join auth.users u on u.id=o.student_id and not u.is_anonymous and u.deleted_at is null
    where o.booked_at>=start_at and o.booked_at<stop_at and o.claim_id is null
  )
  select count(distinct student_id),count(*),count(*) filter(where delivered) into people,bookings,done from cohort;
  return jsonb_build_object('from',to_char(start_at at time zone 'Europe/Istanbul','YYYY-MM-DD'),
    'to',to_char((stop_at at time zone 'Europe/Istanbul')-interval '1 day','YYYY-MM-DD'),
    'bookings',case when people>=5 then bookings end,
    'delivered',case when people>=5 and least(done,bookings-done)>=5 then done end);
end $$;
revoke all on function public.sonlokma_sunum_marketing_web_month() from public,anon,authenticated;
grant execute on function public.sonlokma_sunum_marketing_web_month() to authenticated;

commit;
