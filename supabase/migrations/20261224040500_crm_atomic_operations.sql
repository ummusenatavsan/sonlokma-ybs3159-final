
begin;

alter table crm.students add constraint student_auth_identity_fk foreign key(auth_user_id) references auth.users(id) on delete restrict;
alter table crm.volunteers add constraint volunteer_auth_identity_fk foreign key(auth_user_id) references auth.users(id) on delete restrict;

-- No client execute grant until the student-facing integration is authorized.
create function crm.reserve_suspended(p_unit uuid,p_key text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare student uuid; unit record; package_business uuid; request record;
  verification text; deliveries integer; reservation uuid; item uuid; allocation uuid;
  event record; instant timestamptz;
begin
  if p_key is null or length(p_key) not between 8 and 128 then
    raise exception using errcode='22023',message='Invalid request';
  end if;
  select s.id into student from crm.students s where s.auth_user_id=auth.uid()
    and s.account_status='active' and s.archived_at is null for update;
  if student is null then raise exception using errcode='42501',message='Access denied'; end if;
  select * into request from crm.allocation_requests where student_id=student and request_key=p_key;
  if found then
    if request.unit_id=p_unit and request.allocation_id is not null then return request.allocation_id; end if;
    raise exception using errcode='22023',message='Invalid request identifier';
  end if;
  select * into unit from crm.suspended_package_units where id=p_unit for update;
  instant:=clock_timestamp();
  if unit.id is null or unit.state<>'published' then raise exception using errcode='23514',message='Unit unavailable'; end if;
  select case when occurred_at is not null then status end into verification
    from crm.student_verification_events where student_id=student and recorded_at<=instant
      and (occurred_at is null or occurred_at<=instant)
    order by coalesce(occurred_at,recorded_at) desc,recorded_at desc,id desc limit 1;
  select coalesce(sum(i.delivered_quantity),0) into deliveries
    from crm.reservation_items i join crm.reservations r on r.id=i.reservation_id
    where r.student_id=student and r.current_status='delivered' and exists(
      select 1 from crm.reservation_status_events e where e.reservation_id=r.id and e.status='delivered'
        and e.occurred_at<=instant and e.recorded_at<=instant);
  if verification is distinct from 'verified' or deliveries<8 then
    raise exception using errcode='42501',message='Student not eligible';
  end if;
  select p.business_id into package_business from crm.packages p where p.id=unit.package_id and p.archived_at is null;
  select e.* into event from crm.suspended_package_events e where e.unit_id=p_unit
    and e.event_kind in ('published','republished','withdrawn')
    and e.occurred_at<=instant and e.recorded_at<=instant
    order by e.occurred_at desc,e.recorded_at desc,e.id desc limit 1;
  if package_business is null or event.event_kind is null or event.event_kind='withdrawn'
    or event.food_safe is distinct from true or event.available is distinct from true
    or event.evaluated_at is null or event.evaluated_at>instant
    or event.pickup_window_id is distinct from unit.pickup_window_id
    or not exists(select 1 from crm.pickup_windows w where w.id=unit.pickup_window_id
      and w.business_id=package_business and w.verified_at<=instant and w.ends_at>instant)
    or not exists(select 1 from crm.contribution_payment_records p
      join crm.suspended_contributions c on c.id=p.contribution_id
      where c.id=unit.contribution_id and c.mode='live' and c.unit_contribution_kurus>0
        and p.status='paid' and p.mode='live' and p.external_reference is not null and p.occurred_at<=instant
        and p.amount_kurus::numeric >= c.unit_contribution_kurus::numeric * unit.ordinal)
    or exists(select 1 from crm.contribution_payment_records p where p.contribution_id=unit.contribution_id
      and p.status in ('refunded','reversed','chargeback') and (p.occurred_at is null or p.occurred_at<=instant))
    then raise exception using errcode='23514',message='Unit unavailable'; end if;
  insert into crm.reservations(student_id,business_id,pickup_window_id,kind,booked_at,current_status)
    values(student,package_business,unit.pickup_window_id,'suspended',instant,'reserved') returning id into reservation;
  insert into crm.reservation_items(reservation_id,package_id,business_id,kind,ordered_quantity,unit_price_kurus)
    values(reservation,unit.package_id,package_business,'suspended',1,0) returning id into item;
  insert into crm.reservation_status_events(reservation_id,status,occurred_at,actor_kind)
    values(reservation,'reserved',instant,'student');
  insert into crm.suspended_package_allocations(unit_id,reservation_item_id,package_id,allocated_at,eligibility_delivered_count)
    values(p_unit,item,unit.package_id,instant,deliveries) returning id into allocation;
  update crm.suspended_package_units set state='allocated' where id=p_unit;
  insert into crm.suspended_package_events(contribution_id,unit_id,allocation_id,event_kind,occurred_at)
    values(unit.contribution_id,p_unit,allocation,'allocated',instant);
  insert into crm.allocation_requests(student_id,request_key,unit_id,allocation_id,created_at)
    values(student,p_key,p_unit,allocation,instant);
  return allocation;
end $$;
revoke all on function crm.reserve_suspended(uuid,text) from public,anon,authenticated;

-- A historical classification must reference observable evidence, with a recording time.
create table crm.student_analysis_observations (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references crm.students(id) on delete restrict,
  rule_version_id uuid not null references crm.rule_versions(id) on delete restrict,
  badge_history_id uuid references crm.student_badge_history(id) on delete restrict,
  observed_at timestamptz not null,
  recorded_at timestamptz not null default now(),
  rfm_segment text,
  lifecycle_stage text,
  check(recorded_at>=observed_at),
  check(num_nonnulls(badge_history_id,rfm_segment,lifecycle_stage)>0),
  unique(student_id,rule_version_id,observed_at)
);
alter table crm.student_analysis_observations enable row level security;
revoke all on crm.student_analysis_observations from public,anon,authenticated;
commit;
