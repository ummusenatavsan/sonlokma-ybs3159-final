
begin;

-- Applied on Supabase or an isolated PostgreSQL compatibility harness.
alter table crm.staff_profiles add constraint staff_auth_identity_fk
  foreign key (auth_user_id) references auth.users(id) on delete restrict;
alter table crm.staff_profiles add column access_revision bigint not null default 0;
create unique index staff_roles_one_current on crm.staff_roles(staff_id) where revoked_at is null;
create index support_assignments_current_scope on crm.support_assignments(staff_id,ticket_id) where ended_at is null;

alter table crm.audit_logs
  add column actor_role text check(actor_role in ('ADMIN','MARKETING','SUPPORT')),
  add column reason text,
  add column before_state jsonb,
  add column after_state jsonb;

create function crm.active_staff() returns table(id uuid, name text, role text, revision text)
language sql stable security definer set search_path = ''
as $$
  select p.id,p.display_name,r.code,m.id::text||':'||p.access_revision::text
  from crm.staff_profiles p
  join crm.staff_roles m on m.staff_id=p.id
  join crm.roles r on r.id=m.role_id
  where p.auth_user_id=auth.uid() and p.active and p.archived_at is null
    and m.effective_at<=now() and m.revoked_at is null
$$;

create function crm.can_read_ticket(ticket uuid, actor uuid, role_code text) returns boolean
language sql stable set search_path = ''
as $$
  select role_code='ADMIN' or (role_code='SUPPORT' and exists(
    select 1 from crm.support_assignments a
    where a.ticket_id=ticket and a.staff_id=actor and a.assigned_at<=now() and a.ended_at is null))
$$;

create function public.sonlokma_staff_session() returns jsonb
language sql stable security definer set search_path = ''
as $$ select to_jsonb(s) from crm.active_staff() s $$;

create function public.sonlokma_support_case(p_ticket uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare actor record;
begin
  select * into actor from crm.active_staff();
  if actor.role is null or actor.role not in ('ADMIN','SUPPORT') then
    raise exception using errcode='42501', message='Access denied';
  end if;
  return (
    select jsonb_build_object('id',t.id,'category',t.category,'priority',t.priority,
      'status',t.current_status,'openedAt',t.opened_at,'messages',
      coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'text',m.message,'actor',m.actor_kind,
        'occurredAt',m.occurred_at) order by m.occurred_at,m.id)
        from crm.support_messages m where m.ticket_id=t.id and m.occurred_at<=now()),'[]'::jsonb))
    from crm.support_tickets t where t.id=p_ticket and t.archived_at is null
      and crm.can_read_ticket(t.id,actor.id,actor.role)
  );
end $$;

create function public.sonlokma_support_reply(p_ticket uuid,p_request uuid,p_message text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare actor record; ticket record; previous record;
begin
  select * into actor from crm.active_staff();
  if actor.role is null or actor.role not in ('ADMIN','SUPPORT') then
    raise exception using errcode='42501', message='Access denied';
  end if;
  if p_request is null or p_message is null or length(trim(p_message)) not between 1 and 4000 then
    raise exception using errcode='22023', message='Invalid request';
  end if;
  select * into ticket from crm.support_tickets where id=p_ticket for update;
  if ticket.id is null or ticket.archived_at is not null or
      not crm.can_read_ticket(ticket.id,actor.id,actor.role) then
    raise exception using errcode='42501', message='Access denied';
  end if;
  select * into previous from crm.support_messages where id=p_request;
  if found then
    if previous.ticket_id=p_ticket and previous.staff_id=actor.id and previous.message=trim(p_message) then
      return p_request;
    end if;
    raise exception using errcode='22023', message='Invalid request identifier';
  end if;
  if ticket.current_status in ('resolved','closed') then
    raise exception using errcode='22023', message='Case closed';
  end if;
  insert into crm.support_messages(id,ticket_id,staff_id,actor_kind,is_public,message,occurred_at)
    values(p_request,p_ticket,actor.id,'staff',true,trim(p_message),now());
  insert into crm.audit_logs(staff_id,actor_kind,actor_role,action,target_entity,target_id,request_id,outcome)
    values(actor.id,'staff',actor.role,'support_reply','support_ticket',p_ticket,p_request,'success');
  return p_request;
end $$;

create function crm.audit_staff_change() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare subject uuid; before_value jsonb; after_value jsonb; actor record;
begin
  select * into actor from crm.active_staff();
  if TG_TABLE_NAME='staff_roles' then
    subject:=new.staff_id;
    if not exists(select 1 from crm.staff_profiles where id=subject and auth_user_id is not null) then
      return new;
    end if;
    if TG_OP='UPDATE' then
      before_value:=jsonb_build_object('roleId',old.role_id,'revoked',old.revoked_at is not null);
    end if;
    after_value:=jsonb_build_object('roleId',new.role_id,'revoked',new.revoked_at is not null);
  else
    subject:=new.id;
    before_value:=jsonb_build_object('active',old.active,'archived',old.archived_at is not null,'linked',old.auth_user_id is not null);
    after_value:=jsonb_build_object('active',new.active,'archived',new.archived_at is not null,'linked',new.auth_user_id is not null);
  end if;
  insert into crm.audit_logs(staff_id,actor_kind,actor_role,action,target_entity,target_id,outcome,before_state,after_state)
    values(actor.id,case when actor.id is null then 'maintenance' else 'staff' end,actor.role,
      TG_TABLE_NAME||'_'||lower(TG_OP),'staff_profile',subject,'success',before_value,after_value);
  return new;
end $$;

create function crm.advance_staff_revision() returns trigger
language plpgsql set search_path=''
as $$
begin
  if (old.active,old.archived_at,old.auth_user_id) is distinct from (new.active,new.archived_at,new.auth_user_id) then
    new.access_revision:=old.access_revision+1;
  end if;
  return new;
end $$;
create trigger staff_access_revision before update of active,archived_at,auth_user_id on crm.staff_profiles
  for each row execute function crm.advance_staff_revision();

-- Seed staff have no Auth identity and do not create live account audit events.
create trigger audit_live_staff_roles after insert or update on crm.staff_roles
  for each row when (new.staff_id is not null) execute function crm.audit_staff_change();
create trigger audit_staff_state after update of active,archived_at,auth_user_id on crm.staff_profiles
  for each row execute function crm.audit_staff_change();

revoke all on all functions in schema crm from public,anon,authenticated;
revoke all on function public.sonlokma_staff_session(),public.sonlokma_support_case(uuid),
  public.sonlokma_support_reply(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.sonlokma_staff_session(),public.sonlokma_support_case(uuid),
  public.sonlokma_support_reply(uuid,uuid,text) to authenticated;

-- No client grants or permissive row policies on internal tables.
alter default privileges in schema crm revoke all on tables from public,anon,authenticated;
alter default privileges in schema crm revoke execute on functions from public,anon,authenticated;
commit;
