begin;

-- SonLokma-Sunum only. Reuses the canonical staff RPC; never calls the ADMIN snapshot.
create function public.sonlokma_sunum_marketing_overview() returns jsonb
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
  with paid as (
    select r.value->>'student_id' as student, (e.value->>'occurred_at')::timestamptz as delivered
    from jsonb_array_elements(history->'reservations') r
    join jsonb_array_elements(history->'reservation_status_events') e
      on e.value->>'reservation_id'=r.value->>'id' and e.value->>'status'='delivered'
    where r.value->>'kind'='standard' and (e.value->>'occurred_at')::timestamptz<cutoff
      and exists(select 1 from jsonb_array_elements(history->'reservation_items') i
        where i.value->>'reservation_id'=r.value->>'id' and i.value->>'kind'='standard'
          and (i.value->>'unit_price_kurus')::numeric>0 and (i.value->>'delivered_quantity')::numeric>0)
  ), members as (
    select student,min(delivered)>=start_at as new_student,count(*) filter(where delivered>=start_at) as orders
    from paid group by student
  ), counts as (
    select count(*) filter(where orders>0) as active,count(*) filter(where orders>0 and new_student) as first,
      count(*) filter(where orders>1) as repeat from members
  ), visible as (
    select *, active>=10 and least(first,active-first,repeat,active-repeat)>=5 as safe from counts
  ), categories as (
    select p.value->>'category' as category,count(distinct r.value->>'id') as n
    from jsonb_array_elements(history->'reservations') r
    join jsonb_array_elements(history->'reservation_items') i on i.value->>'reservation_id'=r.value->>'id'
    join jsonb_array_elements(history->'packages') p on p.value->>'id'=i.value->>'package_id'
    where (r.value->>'booked_at')::timestamptz>=start_at and (r.value->>'booked_at')::timestamptz<cutoff
    group by 1
  )
  select jsonb_build_object('from','2026-10-01','to','2026-10-31','asOf',cutoff,'synthetic',true,
    'active',case when safe then active end,'first',case when safe then first end,'repeat',case when safe then repeat end,
    'categories',case when exists(select 1 from categories where n<5) then null else
      (select coalesce(jsonb_agg(jsonb_build_object('label',category,'key',category,'values',jsonb_build_array(n)) order by category),'[]') from categories) end)
  into result from visible;
  return result;
end $$;

create function public.sonlokma_sunum_scoped_facts(p_area text) returns jsonb
language plpgsql stable security definer set search_path=''
as $$
declare actor_role text; actor_id text; history jsonb; facts jsonb;
begin
  actor_role:=public.sonlokma_sunum_staff()->>'role';
  actor_id:=auth.uid()::text;
  if not coalesce((actor_role='MARKETING' and p_area='marketing') or
                  (actor_role='SUPPORT' and p_area in ('overview','support')),false) then
    raise exception using errcode='42501',message='Access denied';
  end if;
  select tables into strict history from crm_private.sonlokma_crm_history;
  select jsonb_object_agg(k,'[]'::jsonb) into facts from jsonb_object_keys(history) k;
  if actor_role='MARKETING' then
    return jsonb_build_object('asOf',statement_timestamp(),'synthetic',true,'tables',facts||jsonb_build_object(
      'campaigns',(select coalesce(jsonb_agg(jsonb_build_object('id',v->'id','name',v->'name','channel',v->'channel',
        'starts_at',v->'starts_at','ends_at',v->'ends_at','status',v->'status','owner_staff_id',v->'owner_staff_id')),'[]')
        from jsonb_array_elements(history->'campaigns') v where v->>'owner_staff_id'=actor_id)));
  end if;
  with current_owners as (
    select distinct on (v->>'ticket_id') v
    from jsonb_array_elements(history->'support_assignments') v
    where (v->>'assigned_at')::timestamptz<=statement_timestamp()
    order by v->>'ticket_id',(v->>'assigned_at')::timestamptz desc,v->>'id' desc
  ), owned as (
    select v from current_owners where v->>'staff_id'=actor_id
      and v->>'ended_at' is null and v->>'unassigned_at' is null
  ), tickets as (
    select t.v from jsonb_array_elements(history->'support_tickets') t(v)
    join owned a on a.v->>'ticket_id'=t.v->>'id'
    where t.v->>'archived_at' is null
  ), timeline as (
    select x.v from jsonb_array_elements(history->'support_status_events') x(v)
    join tickets t on t.v->>'id'=x.v->>'ticket_id'
  ), commitments as (
    select x.v from jsonb_array_elements(history->'support_sla_commitments') x(v)
    join tickets t on t.v->>'id'=x.v->>'ticket_id'
  )
  select facts||jsonb_build_object(
    'support_tickets',(select coalesce(jsonb_agg(jsonb_build_object('id',v->'id','category',v->'category',
      'priority',v->'priority','opened_at',v->'opened_at','current_status',v->'current_status')),'[]') from tickets),
    'support_assignments',(select coalesce(jsonb_agg(jsonb_build_object('id',v->'id','ticket_id',v->'ticket_id',
      'staff_id',v->'staff_id','assigned_at',v->'assigned_at')),'[]') from owned
      where exists(select 1 from tickets where tickets.v->>'id'=owned.v->>'ticket_id')),
    'support_status_events',(select coalesce(jsonb_agg(jsonb_build_object('id',v->'id','ticket_id',v->'ticket_id',
      'status',v->'status','occurred_at',v->'occurred_at')),'[]') from timeline),
    'support_sla_commitments',(select coalesce(jsonb_agg(jsonb_build_object('ticket_id',v->'ticket_id',
      'policy_id',v->'policy_id','first_reply_due_at',v->'first_reply_due_at')),'[]') from commitments),
    'support_sla_policies',(select coalesce(jsonb_agg(jsonb_build_object('id',v->'id','priority',v->'priority',
      'clock_basis',v->'clock_basis','first_reply_minutes',v->'first_reply_minutes')),'[]')
      from jsonb_array_elements(history->'support_sla_policies') v))
  into facts;
  return jsonb_build_object('asOf',statement_timestamp(),'synthetic',true,'tables',facts);
end $$;

revoke all on function public.sonlokma_sunum_marketing_overview(),public.sonlokma_sunum_scoped_facts(text) from public,anon,authenticated;
grant execute on function public.sonlokma_sunum_marketing_overview(),public.sonlokma_sunum_scoped_facts(text) to authenticated;

commit;
