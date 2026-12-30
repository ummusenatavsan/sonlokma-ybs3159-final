begin;

-- Fixed full-campaign cohort. Never returns student, consent, touch, reservation or payment rows.
create function public.sonlokma_sunum_campaign_performance() returns jsonb
language plpgsql stable security definer set search_path=''
as $$
declare history jsonb; result jsonb; actor uuid:=auth.uid();
begin
  if (public.sonlokma_sunum_staff()->>'role') is distinct from 'MARKETING' then
    raise exception using errcode='42501',message='Access denied';
  end if;
  select tables into strict history from crm_private.sonlokma_crm_history;
  with campaigns as (
    select v->>'id' id,v->>'channel' channel,(v->>'starts_at')::timestamptz starts,
      (v->>'ends_at')::timestamptz ends
    from jsonb_array_elements(history->'campaigns') v
  ), consents as materialized (
    select c->>'student_id' student,c->>'channel' channel,e->>'id' id,e->>'status' status,
      (e->>'occurred_at')::timestamptz at
    from jsonb_array_elements(history->'communication_consents') c
    join jsonb_array_elements(history->'consent_events') e on e->>'consent_id'=c->>'id'
  ), consent_lanes as materialized (
    select student,channel,jsonb_agg(jsonb_build_object('id',id,'status',status,'at',at) order by at desc,id desc) events
    from consents group by student,channel
  ), audience as (
    select a->>'campaign_id' campaign,a->>'student_id' student,(a->>'selected_at')::timestamptz selected
    from jsonb_array_elements(history->'campaign_audiences') a
    join campaigns c on c.id=a->>'campaign_id'
    join consent_lanes lane on lane.student=a->>'student_id' and lane.channel=c.channel
    join lateral (
      select g->>'id' id,g->>'status' status from jsonb_array_elements(lane.events) with ordinality as item(g,position)
      where (g->>'at')::timestamptz<=(a->>'selected_at')::timestamptz order by position limit 1
    ) g on g.status='granted' and g.id=a->>'consent_event_id'
  ), touches as (
    select t->>'id' id,c.id campaign,c.channel,t->>'student_id' student,t->>'kind' kind,
      (t->>'occurred_at')::timestamptz at,t->>'evidence_ref' evidence,g.id consent,
      greatest(coalesce((t->>'count')::int,1),1) units
    from jsonb_array_elements(history->'campaign_events') t join campaigns c on c.id=t->>'campaign_id'
    join consent_lanes lane on lane.student=t->>'student_id' and lane.channel=c.channel
    join lateral (
      select g->>'id' id,g->>'status' status from jsonb_array_elements(lane.events) with ordinality as item(g,position)
      where (g->>'at')::timestamptz<=(t->>'occurred_at')::timestamptz order by position limit 1
    ) g on g.status='granted'
    where (t->>'occurred_at')::timestamptz between c.starts and c.ends
      and t->>'kind' in ('reached','opened','clicked','sent','impression')
      and exists(select 1 from audience a where a.campaign=c.id and a.student=t->>'student_id'
        and a.selected<=(t->>'occurred_at')::timestamptz)
  ), candidates as (
    select distinct on (r->>'id') t.campaign,t.student,r->>'id' reservation
    from jsonb_array_elements(history->'campaign_attributions') a
    join touches t on t.id=a->>'touch_event_id' and t.consent=a->>'consent_event_id'
    join jsonb_array_elements(history->'reservations') r on r->>'id'=a->>'reservation_id' and r->>'student_id'=t.student
    join jsonb_array_elements(history->'reservation_status_events') e on e->>'reservation_id'=r->>'id' and e->>'status'='delivered'
    where t.evidence is not null and t.kind in ('reached','opened','clicked') and r->>'kind'='standard'
      and t.at<=(r->>'booked_at')::timestamptz and (r->>'booked_at')::timestamptz<=(e->>'occurred_at')::timestamptz
      and (e->>'occurred_at')::timestamptz<=t.at+interval '168 hours'
      and (a->>'attributed_at')::timestamptz>=(e->>'occurred_at')::timestamptz
      and (a->>'attributed_at')::timestamptz<statement_timestamp()
      and exists(select 1 from jsonb_array_elements(history->'reservation_items') i where i->>'reservation_id'=r->>'id'
        and i->>'kind'='standard' and (i->>'unit_price_kurus')::numeric>0 and (i->>'delivered_quantity')::numeric>0)
    order by r->>'id',t.at desc,a->>'id'
  ), aggregates as (
    select c.id,c.starts,c.ends,
      count(distinct t.student) filter(where t.kind='reached') reached,
      sum(t.units) filter(where t.kind=case when c.channel='e-posta' then 'sent' else 'impression' end) exposures,
      sum(t.units) filter(where t.kind='clicked') clicks,
      (select count(distinct a.student) from candidates a where a.campaign=c.id and exists(
        select 1 from touches h where h.campaign=c.id and h.student=a.student and h.kind='reached')) converted
    from campaigns c
    join crm_private.sunum_presentation_assignments a on a.resource='campaign' and a.record_id::text=c.id and a.staff_id=actor
    left join touches t on t.campaign=c.id
    where c.ends+interval '168 hours'<statement_timestamp()
    group by c.id,c.starts,c.ends
  )
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'startsAt',starts,'endsAt',ends,
    'reached',case when least(converted,reached-converted)>=5 then reached end,
    'converted',case when least(converted,reached-converted)>=5 then converted end,
    'exposures',case when least(clicks,exposures-clicks)>=5 then exposures end,
    'clicks',case when least(clicks,exposures-clicks)>=5 then clicks end) order by id),'[]'::jsonb)
  into result from aggregates;
  return result;
end $$;
revoke all on function public.sonlokma_sunum_campaign_performance() from public,anon,authenticated;
grant execute on function public.sonlokma_sunum_campaign_performance() to authenticated;

commit;
