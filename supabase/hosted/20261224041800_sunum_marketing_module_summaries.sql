begin;

-- One fixed archive population. No caller-controlled dimensions or dates.
create function public.sonlokma_sunum_marketing_module(p_area text) returns jsonb
language plpgsql stable security definer set search_path=''
as $$
declare history jsonb; blocks jsonb;
begin
  if (public.sonlokma_sunum_staff()->>'role') is distinct from 'MARKETING' then raise exception using errcode='42501',message='Access denied'; end if;
  if p_area='capabilities' then return '{"ready":true}'::jsonb; end if;
  if p_area is null or p_area not in ('students','businesses','reservations','suspended','analytics') then
    raise exception using errcode='42501',message='Access denied';
  end if;
  select tables into strict history from crm_private.sonlokma_crm_history;
  if p_area in ('students','analytics') then
    with eligible as materialized (
      select distinct reservation_id from jsonb_to_recordset(history->'reservation_items')
        as i(reservation_id text,kind text,unit_price_kurus numeric,delivered_quantity numeric)
      where kind='standard' and unit_price_kurus>0 and delivered_quantity>0
    ), delivered as (
      select reservation_id,min(occurred_at) delivered from jsonb_to_recordset(history->'reservation_status_events')
        as e(reservation_id text,status text,occurred_at timestamptz)
      where status='delivered' and occurred_at<'2026-11-01 00:00:00+03' group by 1
    ), purchases as (
      select r.student_id,count(*) f,date '2026-10-31'-(max(d.delivered) at time zone 'Europe/Istanbul')::date days
      from jsonb_to_recordset(history->'reservations') r(id text,student_id text,kind text)
      join eligible i on i.reservation_id=r.id join delivered d on d.reservation_id=r.id
      where r.kind='standard' group by 1
    ), counts as (
      select 'segments' key,case when days<=30 and f>=5 then 'Şampiyonlar'
        when days<=60 and f>=3 then 'Sadık müşteriler' when days<=30 and f=1 then 'Yeni müşteriler'
        when days<=30 then 'Potansiyel sadık' when days<=60 then 'İlgi gerektiren'
        when f>=3 then 'Risk altında' when days<=120 then 'Uyuyan müşteriler' else 'Kaybedilmiş müşteriler' end label,count(*) n
      from purchases group by 2
      union all
      select 'behavior',case when f=1 then 'Tek alışveriş' else 'Tekrar alışveriş' end,count(*) from purchases group by 2
    ), grouped as (
      select key,case when min(n)<5 or count(*)<2 then '[]'::jsonb
        else jsonb_agg(jsonb_build_object('label',label,'value',n) order by n desc,label) end rows from counts group by key
    )
    select jsonb_agg(to_jsonb(grouped) order by key) into blocks from grouped;
  elsif p_area in ('businesses','reservations') then
    with bookings as materialized (
      select id,business_id,current_status from jsonb_to_recordset(history->'reservations')
        r(id text,business_id text,booked_at timestamptz,current_status text,kind text)
      where kind='standard' and booked_at<'2026-11-01 00:00:00+03'
    ), counts as (
      select 'demand' key,p.category label,count(distinct r.id) n,count(distinct r.id) safe
      from bookings r join jsonb_to_recordset(history->'reservation_items') i(reservation_id text,package_id text) on i.reservation_id=r.id
      join jsonb_to_recordset(history->'packages') p(id text,category text) on p.id=i.package_id group by 2
      union all
      select 'outcome',case current_status when 'delivered' then 'Teslim edildi' when 'canceled' then 'İptal edildi'
        when 'no_show' then 'Teslim alınmadı' when 'reserved' then 'Ayrılmış' else 'Diğer' end,count(*),count(*)
      from bookings where p_area='reservations' group by 2
      union all
      select 'businesses',p.name,count(*) filter(where r.current_status='delivered'),
        least(count(*) filter(where r.current_status='delivered'),count(*) filter(where r.current_status is distinct from 'delivered'))
      from bookings r join jsonb_to_recordset(history->'businesses') p(id text,name text) on p.id=r.business_id
      where p_area='businesses' group by 2
    ), grouped as (
      select key,case when min(safe)<5 or count(*)<2 then '[]'::jsonb
        else jsonb_agg(jsonb_build_object('label',label,'value',n) order by n desc,label) end rows from counts group by key
    )
    select jsonb_agg(to_jsonb(grouped) order by key) into blocks from grouped;
  else
    with participation as (
      select case when count(*)=1 then 'Bir katkı kaydı' else 'Birden çok katkı kaydı' end label
      from jsonb_to_recordset(history->'suspended_contributions') c(id text,volunteer_id text)
      where volunteer_id is not null group by volunteer_id
    ), counts as (
      select 'participation' key,label,count(*) n from participation group by 2
      union all
      select 'solidarity',case when state='delivered' then 'Teslim edilen' else 'Diğer sonuçlar' end,count(*)
      from jsonb_to_recordset(history->'suspended_package_units') u(state text) group by 2
    ), grouped as (
      select key,case when min(n)<5 or count(*)<2 then '[]'::jsonb
        else jsonb_agg(jsonb_build_object('label',label,'value',n) order by n desc,label) end rows from counts group by key
    )
    select jsonb_agg(to_jsonb(grouped) order by key) into blocks from grouped;
  end if;
  return jsonb_build_object('period',case when p_area='suspended' then 'Tarihsel askıda paket arşivi' else '31 Ekim 2026 arşiv kesimi' end,
    'blocks',coalesce(blocks,'[]'));
end $$;
revoke all on function public.sonlokma_sunum_marketing_module(text) from public,anon,authenticated;
grant execute on function public.sonlokma_sunum_marketing_module(text) to authenticated;

create or replace function public.sonlokma_sunum_campaign_performance() returns jsonb
language plpgsql stable security definer set search_path=''
as $$
declare history jsonb; result jsonb; actor uuid:=auth.uid();
begin
  if (public.sonlokma_sunum_staff()->>'role') is distinct from 'MARKETING' then
    raise exception using errcode='42501',message='Access denied';
  end if;
  select tables into strict history from crm_private.sonlokma_crm_history;
  with campaigns as materialized (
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
  ), audience as materialized (
    select a->>'campaign_id' campaign,a->>'student_id' student,(a->>'selected_at')::timestamptz selected
    from jsonb_array_elements(history->'campaign_audiences') a
    join campaigns c on c.id=a->>'campaign_id'
    join consent_lanes lane on lane.student=a->>'student_id' and lane.channel=c.channel
    join lateral (
      select g->>'id' id,g->>'status' status from jsonb_array_elements(lane.events) with ordinality as item(g,position)
      where (g->>'at')::timestamptz<=(a->>'selected_at')::timestamptz order by position limit 1
    ) g on g.status='granted' and g.id=a->>'consent_event_id'
  ), touches as materialized (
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
  ), paid_items as materialized (
    select distinct reservation_id from jsonb_to_recordset(history->'reservation_items')
      i(reservation_id text,kind text,unit_price_kurus numeric,delivered_quantity numeric)
    where kind='standard' and unit_price_kurus>0 and delivered_quantity>0
  ), delivery_events as materialized (
    select reservation_id,min(occurred_at) delivered from jsonb_to_recordset(history->'reservation_status_events')
      e(reservation_id text,status text,occurred_at timestamptz)
    where status='delivered' group by reservation_id
  ), paid_orders as materialized (
    select r.id,r.student_id,r.booked_at,e.delivered from jsonb_to_recordset(history->'reservations')
      r(id text,student_id text,kind text,booked_at timestamptz)
    join paid_items i on i.reservation_id=r.id join delivery_events e on e.reservation_id=r.id
    where r.kind='standard'
  ), attribution_rows as materialized (
    select * from jsonb_to_recordset(history->'campaign_attributions')
      a(id text,reservation_id text,touch_event_id text,consent_event_id text,attributed_at timestamptz)
  ), candidates as (
    select distinct on (r.id) t.campaign,t.student,r.id reservation
    from attribution_rows a join touches t on t.id=a.touch_event_id and t.consent=a.consent_event_id
    join paid_orders r on r.id=a.reservation_id and r.student_id=t.student
    where t.evidence is not null and t.kind in ('reached','opened','clicked')
      and t.at<=r.booked_at and r.booked_at<=r.delivered and r.delivered<=t.at+interval '168 hours'
      and a.attributed_at>=r.delivered and a.attributed_at<statement_timestamp()
    order by r.id,t.at desc,a.id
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

commit;
