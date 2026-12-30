begin;

create table crm_private.sunum_presentation_assignments (
  fingerprint text not null references crm_private.sonlokma_crm_history(fingerprint),
  resource text not null check(resource in ('campaign','support_ticket')),
  record_id uuid not null,
  staff_id uuid not null references crm_private.staff_profiles(id),
  assigned_at timestamptz not null default statement_timestamp(),
  assigned_by name not null default current_user,
  primary key(fingerprint,resource,record_id)
);
alter table crm_private.sunum_presentation_assignments enable row level security;
revoke all on crm_private.sunum_presentation_assignments from public,anon,authenticated;

do $assign$
declare archive record; marketing uuid; support uuid;
begin
  select fingerprint,tables into strict archive from crm_private.sonlokma_crm_history;
  if archive.fingerprint<>'de006dda112561b6e699d768eeac90118aea0a59e81aa66414da945366937d49'
    or jsonb_array_length(archive.tables->'campaigns')<>8
    or jsonb_array_length(archive.tables->'support_tickets')<>200 then
    raise exception 'Unexpected archive';
  end if;
  select s.id into strict marketing from crm_private.staff_profiles s join auth.users u on u.id=s.id
  where s.active and upper(s.role_code)='MARKETING' and u.email_confirmed_at is not null and not u.is_anonymous
    and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
    and not exists(select 1 from public.profiles p where p.id=s.id);
  select s.id into strict support from crm_private.staff_profiles s join auth.users u on u.id=s.id
  where s.active and upper(s.role_code)='SUPPORT' and u.email_confirmed_at is not null and not u.is_anonymous
    and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
    and not exists(select 1 from public.profiles p where p.id=s.id);
  insert into crm_private.sunum_presentation_assignments(fingerprint,resource,record_id,staff_id)
    select archive.fingerprint,'campaign',(v->>'id')::uuid,marketing from jsonb_array_elements(archive.tables->'campaigns') v
    union all
    select archive.fingerprint,'support_ticket',(v->>'id')::uuid,support from jsonb_array_elements(archive.tables->'support_tickets') v;
end $assign$;

create or replace function public.sonlokma_sunum_scoped_facts(p_area text) returns jsonb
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
        'starts_at',v->'starts_at','ends_at',v->'ends_at','status',v->'status','owner_staff_id',a.staff_id)),'[]')
        from jsonb_array_elements(history->'campaigns') v
        join crm_private.sunum_presentation_assignments a on a.record_id::text=v->>'id'
        where a.resource='campaign' and a.staff_id::text=actor_id)));
  end if;
  with owned as (
    select jsonb_build_object('id',a.record_id,'ticket_id',a.record_id,'staff_id',a.staff_id,
      'assigned_at',a.assigned_at) as v
    from crm_private.sunum_presentation_assignments a
    where a.resource='support_ticket' and a.staff_id::text=actor_id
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
    'reservations',(select coalesce(jsonb_agg(jsonb_build_object('id',r->'id','kind',r->'kind',
      'booked_at',r->'booked_at','current_status',r->'current_status')),'[]')
      from jsonb_array_elements(history->'reservations') r where exists(select 1 from tickets t where t.v->>'reservation_id'=r->>'id')),
    'reservation_status_events',(select coalesce(jsonb_agg(jsonb_build_object('reservation_id',e->'reservation_id',
      'status',e->'status','occurred_at',e->'occurred_at')),'[]')
      from jsonb_array_elements(history->'reservation_status_events') e where exists(select 1 from tickets t where t.v->>'reservation_id'=e->>'reservation_id')),
    'support_tickets',(select coalesce(jsonb_agg(jsonb_build_object('id',v->'id','category',v->'category',
      'priority',v->'priority','reservation_id',v->'reservation_id','opened_at',v->'opened_at','current_status',v->'current_status')),'[]') from tickets),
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

commit;
