
begin;

create function crm.has_campaign_audience(p_plan jsonb) returns boolean
language sql stable set search_path=''
as $$
  select jsonb_typeof(p_plan->'rules')='object'
    and not exists(select 1 from jsonb_each_text(p_plan->'rules') where value is distinct from '')
    and (select count(*) from (
      select s.id from crm.students s join crm.communication_consents c on c.student_id=s.id and c.channel=p_plan->>'channel'
      where s.archived_at is null and s.account_status='active' and
        (select e.status from crm.consent_events e where e.consent_id=c.id and e.occurred_at<=now()
          order by e.occurred_at desc,(e.status='granted'),e.id limit 1)='granted'
      limit 5) eligible)>=5
$$;
revoke all on function crm.has_campaign_audience(jsonb) from public,anon,authenticated;

create function public.sonlokma_campaign_operation(p_id uuid,p_action text,p_version integer,p_payload jsonb) returns uuid
language plpgsql security definer set search_path=''
as $$
declare actor record; prior record; next_state text; candidate jsonb; title text; channel_name text;
  from_day date; to_day date; budget bigint; reason text; receipt record;
begin
  select * into actor from crm.active_staff();
  if actor.role is null or actor.role not in ('ADMIN','MARKETING') then raise exception using errcode='42501',message='Access denied'; end if;
  if p_id is null or p_action is null or p_action not in ('create','edit','submit','approve','reject','request-changes','archive')
      or jsonb_typeof(p_payload) is distinct from 'object' or pg_column_size(p_payload)>8192 then
    raise exception using errcode='22023',message='Invalid request';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_id::text,0));
  select * into prior from crm.campaigns where id=p_id for update;
  if p_action='create' then
    if prior.id is not null then
      if prior.owner_staff_id=actor.id and prior.plan=p_payload->'plan' and
        exists(select 1 from crm.audit_logs where target_id=p_id and action='campaign_create'
          and after_state->>'status'=case when p_payload->'submit'='true'::jsonb then 'pending' else 'draft' end) then return p_id; end if;
      raise exception using errcode='23505',message='Request identifier reused';
    end if;
    candidate:=p_payload->'plan';
  else
    if prior.id is null or prior.plan is null or (actor.role<>'ADMIN' and prior.owner_staff_id is distinct from actor.id) then
      raise exception using errcode='42501',message='Access denied';
    end if;
    select a.staff_id,a.action,a.reason,a.after_state into receipt from crm.audit_logs a
      where a.target_id=p_id and a.target_entity='campaign' and a.after_state->>'revision'=(p_version+1)::text
      order by a.occurred_at desc limit 1;
    if found and receipt.staff_id=actor.id and receipt.action='campaign_'||p_action and
      receipt.reason is not distinct from nullif(trim(coalesce(p_payload->>'reason','')),'') and
      (p_action<>'edit' or prior.revision=p_version+1 and prior.plan=p_payload->'plan') then return p_id; end if;
    if p_version is distinct from prior.revision then raise exception using errcode='40001',message='Campaign revision changed'; end if;
    candidate:=case when p_action='edit' then p_payload->'plan' else prior.plan end;
  end if;
  reason:=nullif(trim(coalesce(p_payload->>'reason','')),'');
  title:=trim(candidate->>'name');
  channel_name:=candidate->>'channel';
  if p_action in ('create','edit') then
    if jsonb_typeof(candidate) is distinct from 'object' or
      coalesce(length(title),0) not between 3 and 90 or channel_name is null or channel_name not in ('uygulama','e-posta') or
      coalesce(candidate->>'goal','') not in ('İlk sipariş','Yeniden etkileşim','Yeniden kazanım','Sadakat','Kategori fırsatı') or
      coalesce(candidate->>'type','') not in ('Edinim','Bağlılık','Geri kazanım') or
      coalesce(length(candidate->>'message'),0) not between 5 and 700 or
      coalesce(candidate->>'budget','') !~ '^[0-9]{1,7}(\.[0-9]{1,2})?$' or
      coalesce(candidate->>'from','') !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$' or
      coalesce(candidate->>'to','') !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$' or
      jsonb_typeof(candidate->'rules') is distinct from 'object' or coalesce(candidate->>'promotion','')<>'' then
      raise exception using errcode='22023',message='Invalid campaign plan';
    end if;
    from_day:=(candidate->>'from')::date; to_day:=(candidate->>'to')::date;
    budget:=((candidate->>'budget')::numeric*100)::bigint;
    if from_day<(now() at time zone 'Europe/Istanbul')::date or to_day-from_day not between 0 and 180 then
      raise exception using errcode='22023',message='Invalid campaign dates';
    end if;
  end if;
  next_state:=case
    when p_action='create' then case when p_payload->'submit'='true'::jsonb then 'pending' else 'draft' end
    when p_action='edit' and prior.status in ('draft','changes') then prior.status
    when p_action='submit' and prior.status in ('draft','changes') then 'pending'
    when p_action='approve' and prior.status='pending' and actor.role='ADMIN' then 'approved'
    when p_action='reject' and prior.status='pending' and actor.role='ADMIN' then 'rejected'
    when p_action='request-changes' and prior.status='pending' and actor.role='ADMIN' then 'changes'
    when p_action='archive' and prior.status in ('draft','changes') and actor.role='ADMIN' then 'archived'
  end;
  if next_state is null then raise exception using errcode='42501',message='Transition denied'; end if;
  if next_state in ('pending','approved') and crm.has_campaign_audience(candidate) is distinct from true then
    raise exception using errcode='23514',message='Eligible cohort required';
  end if;
  if p_action in ('approve','reject','request-changes','archive') and coalesce(length(reason),0) not between 5 and 240 then
    raise exception using errcode='22023',message='Reason required';
  end if;
  if length(reason)>240 then raise exception using errcode='22023',message='Reason too long'; end if;
  if p_action='create' then
    insert into crm.campaigns(id,owner_staff_id,plan,revision,name,channel,starts_at,ends_at,budget_kurus,status)
      values(p_id,actor.id,candidate,1,title,channel_name,from_day::timestamp at time zone 'Europe/Istanbul',
        (to_day+1)::timestamp at time zone 'Europe/Istanbul',budget,next_state);
  elsif p_action='edit' then
    update crm.campaigns set plan=candidate,revision=prior.revision+1,name=title,channel=channel_name,
      starts_at=from_day::timestamp at time zone 'Europe/Istanbul',ends_at=(to_day+1)::timestamp at time zone 'Europe/Istanbul',
      budget_kurus=budget where id=p_id;
  else
    update crm.campaigns set revision=prior.revision+1,status=next_state where id=p_id;
  end if;
  insert into crm.audit_logs(staff_id,actor_kind,actor_role,action,target_entity,target_id,reason,outcome,before_state,after_state)
    values(actor.id,'staff',actor.role,'campaign_'||p_action,'campaign',p_id,reason,'success',
      jsonb_build_object('status',prior.status),jsonb_build_object('status',next_state,'revision',coalesce(prior.revision,0)+1));
  return p_id;
end $$;
revoke all on function public.sonlokma_campaign_operation(uuid,text,integer,jsonb) from public,anon,authenticated;
grant execute on function public.sonlokma_campaign_operation(uuid,text,integer,jsonb) to authenticated;
commit;
