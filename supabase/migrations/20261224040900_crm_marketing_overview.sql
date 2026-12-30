
begin;
create function public.sonlokma_marketing_overview() returns jsonb
language plpgsql stable security definer set search_path=''
as $$
declare actor record; window_end timestamptz; window_start timestamptz; result jsonb; synthetic boolean;
begin
  select * into actor from crm.active_staff();
  if actor.role is distinct from 'MARKETING' then raise exception using errcode='42501',message='Access denied'; end if;
  select exists(select 1 from crm.source_batches b where b.synthetic) into synthetic;
  if synthetic and coalesce(current_setting('sonlokma.isolated_test',true),'')<>'on' then
    raise exception using errcode='22023',message='Synthetic data is isolated';
  end if;
  window_end:=date_trunc('month',statement_timestamp() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul';
  if synthetic then window_end:='2026-12-01 00:00:00+03'; end if;
  window_start:=((window_end at time zone 'Europe/Istanbul')-interval '1 month') at time zone 'Europe/Istanbul';
  with verified as (
    select s.student_id,s.reservation_id,s.delivered_at
    from crm.standard_delivered_sales s
    where s.delivered_at<window_end and (synthetic or exists(
      select 1 from crm.payment_records p where p.reservation_id=s.reservation_id and p.mode='live'
        and p.status='paid' and p.external_reference is not null and p.amount_kurus=s.gross_kurus
        and p.occurred_at<=s.delivered_at))
      and not exists(select 1 from crm.payment_records p where p.reservation_id=s.reservation_id and p.mode='live'
        and p.status in ('refunded','reversed','chargeback') and (p.occurred_at is null or p.occurred_at<window_end))
  ), members as (
    select student_id,min(delivered_at)>=window_start as new_student,
      count(*) filter(where delivered_at>=window_start) as orders
    from verified group by student_id
  ), counts as (
    select count(*) filter(where orders>0) as active,
      count(*) filter(where orders>0 and new_student) as first,
      count(*) filter(where orders>1) as repeat
    from members
  ), categories as (
    select p.category,count(distinct i.reservation_id) as n
    from crm.reservations r join crm.reservation_items i on i.reservation_id=r.id join crm.packages p on p.id=i.package_id
    where r.booked_at>=window_start and r.booked_at<window_end group by p.category
  )
  select jsonb_build_object('from',to_char(window_start at time zone 'Europe/Istanbul','YYYY-MM-DD'),
    'to',to_char((window_end at time zone 'Europe/Istanbul')-interval '1 day','YYYY-MM-DD'),
    'asOf',window_end,'synthetic',synthetic,
    'active',case when active>=10 and least(first,active-first,repeat,active-repeat)>=5 then active end,
    'first',case when active>=10 and least(first,active-first,repeat,active-repeat)>=5 then first end,
    'repeat',case when active>=10 and least(first,active-first,repeat,active-repeat)>=5 then repeat end,
    'categories',case when exists(select 1 from categories where n<5) then null else
      (select coalesce(jsonb_agg(jsonb_build_object('label',category,'key',category,'values',jsonb_build_array(n)) order by category),'[]') from categories) end)
    into result from counts;
  return result;
end $$;
revoke all on function public.sonlokma_marketing_overview() from public,anon,authenticated;
grant execute on function public.sonlokma_marketing_overview() to authenticated;
commit;
