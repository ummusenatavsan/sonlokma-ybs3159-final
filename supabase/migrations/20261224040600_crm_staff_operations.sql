
begin;

create function public.sonlokma_staff_access(p_staff uuid,p_role text,p_active boolean,p_reason text) returns void
language plpgsql security definer set search_path=''
as $$
declare actor record; target uuid; next_role uuid; prior_role uuid; instant timestamptz;
begin
  -- Serialize access mutations and re-read the caller after waiting.
  perform pg_advisory_xact_lock(17240600);
  select * into actor from crm.active_staff();
  if actor.role is distinct from 'ADMIN' or actor.id=p_staff then
    raise exception using errcode='42501',message='Access denied';
  end if;
  if p_active is null or p_role is null or p_role not in ('ADMIN','MARKETING','SUPPORT')
    or p_reason is null or length(trim(p_reason)) not between 3 and 240 then
    raise exception using errcode='22023',message='Invalid staff operation';
  end if;
  select id into target from crm.staff_profiles where id=p_staff
    and auth_user_id is not null and archived_at is null for update;
  if target is null then raise exception using errcode='42501',message='Access denied'; end if;
  insert into crm.roles(code,label) values(p_role,case p_role
    when 'ADMIN' then 'Yönetici' when 'MARKETING' then 'Pazarlama' else 'Müşteri Hizmetleri' end)
    on conflict(code) do nothing;
  select id into next_role from crm.roles where code=p_role;
  select role_id into prior_role from crm.staff_roles where staff_id=target and revoked_at is null;
  instant:=clock_timestamp();
  if next_role is distinct from prior_role then
    update crm.staff_roles set revoked_at=greatest(effective_at,instant) where staff_id=target and revoked_at is null;
    insert into crm.staff_roles(staff_id,role_id,effective_at) values(target,next_role,instant);
  end if;
  update crm.staff_profiles set active=p_active where id=target and active is distinct from p_active;
  insert into crm.audit_logs(staff_id,actor_kind,actor_role,action,target_entity,target_id,reason,outcome)
    values(actor.id,'staff',actor.role,'staff_access','staff_profile',target,trim(p_reason),'success');
end $$;

create function public.sonlokma_cancel_reservation(p_reservation uuid,p_request uuid,p_reason text) returns uuid
language plpgsql security definer set search_path=''
as $$
declare actor record; booking record; prior record;
begin
  select * into actor from crm.active_staff();
  if actor.role is distinct from 'ADMIN' then raise exception using errcode='42501',message='Access denied'; end if;
  if p_request is null or p_reason is null or length(trim(p_reason)) not between 3 and 240 then
    raise exception using errcode='22023',message='Invalid request';
  end if;
  select * into booking from crm.reservations where id=p_reservation and archived_at is null and kind='standard' for update;
  if booking.id is null then raise exception using errcode='42501',message='Access denied'; end if;
  select * into prior from crm.reservation_status_events where id=p_request;
  if found then
    if prior.staff_id=actor.id and prior.reservation_id=p_reservation and prior.status='canceled'
      and prior.reason=trim(p_reason) then return p_request; end if;
    raise exception using errcode='22023',message='Invalid request identifier';
  end if;
  if booking.current_status<>'reserved' or exists(select 1 from crm.payment_records p
    where p.reservation_id=p_reservation and p.status in ('paid','simulated_paid')) then
    raise exception using errcode='23514',message='Transition requires financial review';
  end if;
  update crm.reservations set current_status='canceled' where id=p_reservation;
  insert into crm.reservation_status_events(id,reservation_id,status,occurred_at,reason,staff_id,actor_kind)
    values(p_request,p_reservation,'canceled',now(),trim(p_reason),actor.id,'staff');
  insert into crm.audit_logs(staff_id,actor_kind,actor_role,action,target_entity,target_id,request_id,outcome,before_state,after_state)
    values(actor.id,'staff',actor.role,'cancel_reservation','reservation',p_reservation,p_request,'success',
      '{"status":"reserved"}','{"status":"canceled"}');
  return p_request;
end $$;

revoke all on function public.sonlokma_staff_access(uuid,text,boolean,text),public.sonlokma_cancel_reservation(uuid,uuid,text)
  from public,anon,authenticated;
grant execute on function public.sonlokma_staff_access(uuid,text,boolean,text),public.sonlokma_cancel_reservation(uuid,uuid,text)
  to authenticated;

create function public.sonlokma_archive_student(p_student uuid,p_reason text) returns uuid
language plpgsql security definer set search_path=''
as $$
declare actor record; row_before record;
begin
  select * into actor from crm.active_staff();
  if actor.role is distinct from 'ADMIN' then raise exception using errcode='42501',message='Access denied'; end if;
  if p_reason is null or length(trim(p_reason)) not between 3 and 240 then
    raise exception using errcode='22023',message='Invalid reason';
  end if;
  select id,archived_at into row_before from crm.students where id=p_student for update;
  if row_before.id is null then raise exception using errcode='42501',message='Access denied'; end if;
  if row_before.archived_at is not null then return p_student; end if;
  update crm.students set archived_at=clock_timestamp() where id=p_student;
  insert into crm.audit_logs(staff_id,actor_kind,actor_role,action,target_entity,target_id,reason,outcome,before_state,after_state)
    values(actor.id,'staff',actor.role,'archive_student','student',p_student,trim(p_reason),'success',
      '{"archived":false}','{"archived":true}');
  return p_student;
end $$;

create function public.sonlokma_assign_support(p_ticket uuid,p_staff uuid,p_request uuid,p_reason text) returns uuid
language plpgsql security definer set search_path=''
as $$
declare actor record; ticket record; prior record; current_assignment record; instant timestamptz;
begin
  select * into actor from crm.active_staff();
  if actor.role is distinct from 'ADMIN' then raise exception using errcode='42501',message='Access denied'; end if;
  if p_request is null or p_reason is null or length(trim(p_reason)) not between 3 and 240 then
    raise exception using errcode='22023',message='Invalid request';
  end if;
  select id,current_status into ticket from crm.support_tickets where id=p_ticket and archived_at is null for update;
  if ticket.id is null then raise exception using errcode='42501',message='Access denied'; end if;
  select * into prior from crm.support_assignments where id=p_request;
  if found then
    if prior.ticket_id=p_ticket and prior.staff_id=p_staff and exists(
      select 1 from crm.audit_logs where request_id=p_request and staff_id=actor.id
        and action='assign_support' and reason=trim(p_reason)) then return p_request; end if;
    raise exception using errcode='22023',message='Invalid request identifier';
  end if;
  if ticket.current_status in ('resolved','closed') or not exists(
    select 1 from crm.staff_profiles p join crm.staff_roles m on m.staff_id=p.id join crm.roles r on r.id=m.role_id
    where p.id=p_staff and p.auth_user_id is not null and p.active and p.archived_at is null
      and m.effective_at<=now() and m.revoked_at is null and r.code='SUPPORT') then
    raise exception using errcode='23514',message='Invalid assignment';
  end if;
  select * into current_assignment from crm.support_assignments where ticket_id=p_ticket and ended_at is null;
  instant:=clock_timestamp();
  update crm.support_assignments set ended_at=instant where id=current_assignment.id;
  insert into crm.support_assignments(id,ticket_id,staff_id,assigned_at) values(p_request,p_ticket,p_staff,instant);
  insert into crm.audit_logs(staff_id,actor_kind,actor_role,action,target_entity,target_id,request_id,reason,outcome,before_state,after_state)
    values(actor.id,'staff',actor.role,'assign_support','support_ticket',p_ticket,p_request,trim(p_reason),'success',
      jsonb_build_object('staffId',current_assignment.staff_id),jsonb_build_object('staffId',p_staff));
  return p_request;
end $$;
revoke all on function public.sonlokma_archive_student(uuid,text),public.sonlokma_assign_support(uuid,uuid,uuid,text)
  from public,anon,authenticated;
grant execute on function public.sonlokma_archive_student(uuid,text),public.sonlokma_assign_support(uuid,uuid,uuid,text)
  to authenticated;
commit;
