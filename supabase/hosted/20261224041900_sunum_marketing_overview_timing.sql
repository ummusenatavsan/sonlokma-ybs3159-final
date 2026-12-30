begin;

-- Preserve the existing role gate, interval, response and suppression rules.
create or replace function public.sonlokma_sunum_marketing_overview() returns jsonb
language plpgsql stable security definer set search_path=''
as $$
declare history jsonb; cutoff timestamptz; start_at timestamptz; result jsonb;
begin
  if (public.sonlokma_sunum_staff()->>'role') is distinct from 'MARKETING' then
    raise exception using errcode='42501',message='Access denied';
  end if;
  select tables into strict history from crm_private.sonlokma_crm_history;
  -- Last fully covered month of the approved standard reservation archive.
  cutoff:='2026-11-01 00:00:00+03';
  start_at:='2026-10-01 00:00:00+03';
  with reservations as materialized (
    select id,student_id,booked_at,kind from jsonb_to_recordset(history->'reservations')
      r(id text,student_id text,booked_at timestamptz,kind text)
  ), items as materialized (
    select reservation_id,package_id,kind,unit_price_kurus,delivered_quantity
    from jsonb_to_recordset(history->'reservation_items')
      i(reservation_id text,package_id text,kind text,unit_price_kurus numeric,delivered_quantity numeric)
  ), eligible as materialized (
    select distinct reservation_id from items where kind='standard' and unit_price_kurus>0 and delivered_quantity>0
  ), paid as (
    select r.student_id as student,e.occurred_at as delivered
    from reservations r join eligible i on i.reservation_id=r.id
    join jsonb_to_recordset(history->'reservation_status_events')
      e(reservation_id text,status text,occurred_at timestamptz)
      on e.reservation_id=r.id and e.status='delivered'
    where r.kind='standard' and e.occurred_at<cutoff
  ), members as (
    select student,min(delivered)>=start_at as new_student,count(*) filter(where delivered>=start_at) as orders
    from paid group by student
  ), counts as (
    select count(*) filter(where orders>0) as active,count(*) filter(where orders>0 and new_student) as first,
      count(*) filter(where orders>1) as repeat from members
  ), visible as (
    select *, active>=10 and least(first,active-first,repeat,active-repeat)>=5 as safe from counts
  ), categories as (
    select p.category,count(distinct r.id) as n
    from reservations r join items i on i.reservation_id=r.id
    join jsonb_to_recordset(history->'packages') p(id text,category text) on p.id=i.package_id
    where r.booked_at>=start_at and r.booked_at<cutoff
    group by 1
  )
  select jsonb_build_object('from','2026-10-01','to','2026-10-31','asOf',cutoff,'synthetic',true,
    'active',case when safe then active end,'first',case when safe then first end,'repeat',case when safe then repeat end,
    'categories',case when exists(select 1 from categories where n<5) then null else
      (select coalesce(jsonb_agg(jsonb_build_object('label',category,'key',category,'values',jsonb_build_array(n)) order by category),'[]') from categories) end)
  into result from visible;
  return result;
end $$;

commit;
