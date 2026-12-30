
begin;

-- Restricted operational projection for the first connected dashboard.
create function public.sonlokma_overview_facts() returns jsonb
language plpgsql stable security definer set search_path=''
as $$
declare actor record; cut timestamptz:=statement_timestamp(); result jsonb;
begin
  select * into actor from crm.active_staff();
  if actor.role is distinct from 'ADMIN' then
    raise exception using errcode='42501',message='Access denied';
  end if;
  if exists(select 1 from crm.source_batches where synthetic) then
    raise exception using errcode='22023',message='Connected analytics requires non-synthetic data';
  end if;
  if (select count(*) from (select id from crm.reservations limit 10001) r)>10000 then
    raise exception using errcode='54000',message='Analytics projection limit exceeded';
  end if;
  with paid as (
    select s.reservation_id from crm.standard_delivered_sales s join crm.payment_records p on p.reservation_id=s.reservation_id
    where p.mode='live' and p.status='paid' and p.external_reference is not null and p.occurred_at<=s.delivered_at
      and not exists(select 1 from crm.payment_records reversal where reversal.reservation_id=s.reservation_id
        and reversal.mode='live' and reversal.status in ('refunded','reversed','chargeback')
        and (reversal.occurred_at is null or reversal.occurred_at<cut))
    group by s.reservation_id,s.gross_kurus
    having count(*)=1 and sum(p.amount_kurus)=s.gross_kurus
  )
  select jsonb_build_object('asOf',cut,'tables',jsonb_build_object(
    'reservations',coalesce((select jsonb_agg(to_jsonb(r)) from
      (select id,student_id,kind,booked_at,current_status from crm.reservations where booked_at<cut) r),'[]'::jsonb),
    'reservation_items',coalesce((select jsonb_agg(to_jsonb(i)) from
      (select x.id,x.reservation_id,x.package_id,x.kind,x.delivered_quantity,x.ordered_quantity,
        case when p.reservation_id is not null then x.unit_price_kurus else 0 end as unit_price_kurus
       from crm.reservation_items x left join paid p on p.reservation_id=x.reservation_id) i),'[]'::jsonb),
    'reservation_status_events',coalesce((select jsonb_agg(to_jsonb(e)) from
      (select reservation_id,status,occurred_at,actor_kind from crm.reservation_status_events
       where recorded_at<=cut and (occurred_at is null or occurred_at<cut)) e),'[]'::jsonb),
    'packages',coalesce((select jsonb_agg(to_jsonb(p)) from (select id,category from crm.packages) p),'[]'::jsonb),
    'support_tickets',coalesce((select jsonb_agg(to_jsonb(t)) from
      (select id,category,priority,opened_at,reservation_id from crm.support_tickets where opened_at<cut) t),'[]'::jsonb),
    'support_status_events',coalesce((select jsonb_agg(to_jsonb(e)) from
      (select ticket_id,status,occurred_at from crm.support_status_events where occurred_at<cut) e),'[]'::jsonb),
    'support_assignments','[]'::jsonb,
    'support_sla_commitments',coalesce((select jsonb_agg(to_jsonb(c)) from (select ticket_id from crm.support_sla_commitments) c),'[]'::jsonb),
    'support_messages',coalesce((select jsonb_agg(to_jsonb(m)) from
      (select ticket_id,actor_kind,is_public,occurred_at from crm.support_messages where occurred_at<cut) m),'[]'::jsonb),
    'contribution_payment_records',coalesce((select jsonb_agg(to_jsonb(p)) from
      (select contribution_id,amount_kurus,status,occurred_at from crm.contribution_payment_records
       where status='paid' and mode='live' and external_reference is not null and occurred_at<cut) p),'[]'::jsonb),
    'suspended_package_units',coalesce((select jsonb_agg(to_jsonb(u)) from
      (select id,contribution_id from crm.suspended_package_units) u),'[]'::jsonb),
    'suspended_package_events',coalesce((select jsonb_agg(to_jsonb(e)) from
      (select contribution_id,event_kind,occurred_at from crm.suspended_package_events
       where recorded_at<=cut and occurred_at<cut) e),'[]'::jsonb),
    'suspended_package_allocations',coalesce((select jsonb_agg(to_jsonb(a)) from
      (select unit_id,allocated_at,ended_at,outcome from crm.suspended_package_allocations where allocated_at<cut) a),'[]'::jsonb)
  )) into result;
  if pg_column_size(result)>12000000 then raise exception using errcode='54000',message='Analytics projection limit exceeded'; end if;
  return result;
end $$;

revoke all on function public.sonlokma_overview_facts() from public,anon,authenticated;
grant execute on function public.sonlokma_overview_facts() to authenticated;
commit;
