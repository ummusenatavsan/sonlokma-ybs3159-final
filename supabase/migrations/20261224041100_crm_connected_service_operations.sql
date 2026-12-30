
begin;
alter table crm.compensation_coupons add column proposed_by uuid references crm.staff_profiles(id) on delete restrict,
  add column proposed_at timestamptz, add column amount_kurus crm.kurus;
create unique index audit_connected_operation_request on crm.audit_logs(request_id)
  where request_id is not null and action in ('support_transition','support_review','support_propose','support_decide','publish_suspended');

create function public.sonlokma_support_operation(p_ticket uuid,p_request uuid,p_action text,p_decision text,p_reason text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare actor record; ticket record; prior record; review record; coupon record; reservation record;
  instant timestamptz; policy uuid; drop_points numeric; percent_off numeric; sale numeric; current_amount numeric;
begin
  select * into actor from crm.active_staff();
  if actor.role is null or actor.role not in ('ADMIN','SUPPORT') or
     (p_action in ('review','decide') and actor.role<>'ADMIN') then
    raise exception using errcode='42501',message='Access denied';
  end if;
  if p_request is null or p_action is null or p_action not in ('transition','review','propose','decide')
      or coalesce(length(trim(p_reason)),0) not between 5 and 240 then
    raise exception using errcode='22023',message='Invalid request';
  end if;
  select * into ticket from crm.support_tickets where id=p_ticket and archived_at is null for update;
  if ticket.id is null or not crm.can_read_ticket(p_ticket,actor.id,actor.role) then
    raise exception using errcode='42501',message='Access denied';
  end if;
  select * into prior from crm.audit_logs where request_id=p_request and target_entity='support_ticket';
  if found then
    if prior.staff_id=actor.id and prior.target_id=p_ticket and prior.action='support_'||p_action and prior.reason=trim(p_reason)
      and prior.after_state->>'decision' is not distinct from p_decision then return p_request; end if;
    raise exception using errcode='22023',message='Invalid request identifier';
  end if;
  instant:=clock_timestamp();
  if p_action='transition' then
    if not ((ticket.current_status in ('open','resolved') and p_decision='in_progress') or
      (ticket.current_status='in_progress' and p_decision='resolved')) or p_decision is null then
      raise exception using errcode='23514',message='Invalid transition';
    end if;
    update crm.support_tickets set current_status=p_decision where id=p_ticket;
    insert into crm.support_status_events(id,ticket_id,status,occurred_at,staff_id)
      values(p_request,p_ticket,p_decision,instant,actor.id);
  else
    select * into reservation from crm.reservations where id=ticket.reservation_id;
    select * into review from crm.complaint_reviews where ticket_id=p_ticket order by reviewed_at desc nulls last,id limit 1 for update;
    select * into coupon from crm.compensation_coupons where complaint_review_id=review.id for update;
    select spec.drop,spec.rate into drop_points,percent_off from
      (values ('missing_item',-3,30),('late_pickup',-2,20),('package_canceled',-5,50),('freshness',-4,40)) spec(category,drop,rate)
      where spec.category=ticket.category;
    if drop_points is null or reservation.id is null or ticket.business_id is distinct from reservation.business_id or
        ticket.student_id is distinct from reservation.student_id then
      raise exception using errcode='23514',message='Complaint evidence required';
    end if;
    if p_action='review' then
      if p_decision is null or p_decision not in ('verified','unverified') or
          (review.id is not null and review.status<>'pending') then
        raise exception using errcode='23514',message='Complaint already decided or invalid decision';
      end if;
      if p_decision='verified' and ticket.category='package_canceled' and not exists(
        select 1 from crm.reservation_status_events e where e.reservation_id=reservation.id and e.status='canceled'
          and e.actor_kind='business' and e.occurred_at<=instant and e.recorded_at<=instant) then
        raise exception using errcode='23514',message='Business evidence required';
      end if;
      select id into policy from crm.rule_versions where code='complaint-matrix' and effective_at<=instant order by version desc limit 1;
      if policy is null then raise exception using errcode='23514',message='Complaint policy missing'; end if;
      if review.id is null then
        insert into crm.complaint_reviews(id,ticket_id,business_id,incident_key,category,status,reviewed_at,reviewer_staff_id,rule_version_id)
          values(p_request,p_ticket,ticket.business_id,reservation.id::text||':'||ticket.category,ticket.category,
            case when p_decision='verified' then 'verified' else 'rejected' end,instant,actor.id,policy);
      else
        update crm.complaint_reviews set status=case when p_decision='verified' then 'verified' else 'rejected' end,
          reviewed_at=instant,reviewer_staff_id=actor.id,rule_version_id=policy where id=review.id;
      end if;
      if p_decision='verified' then
        insert into crm.business_trust_events(business_id,complaint_review_id,event_kind,delta,occurred_at)
          values(ticket.business_id,coalesce(review.id,p_request),'deduction',drop_points,instant);
      end if;
    else
      if review.status is distinct from 'verified' then raise exception using errcode='23514',message='Verified review required'; end if;
      if p_action='propose' or (p_action='decide' and p_decision='approved') then
        select sum(i.unit_price_kurus::numeric*i.ordered_quantity) into sale from crm.reservation_items i
          where i.reservation_id=reservation.id and i.kind='standard';
        if sale is null or sale<=0 or not exists(
            select 1 from crm.payment_records p where p.reservation_id=reservation.id and p.status='paid'
              and p.mode='live' and p.external_reference is not null and p.amount_kurus=sale and p.occurred_at<=instant)
            or exists(select 1 from crm.payment_records p where p.reservation_id=reservation.id and p.mode='live'
              and p.status in ('refunded','reversed','chargeback') and (p.occurred_at is null or p.occurred_at<=instant)) then
          raise exception using errcode='23514',message='Payment evidence required';
        end if;
        current_amount:=round(sale*percent_off/100);
      end if;
      if p_action='propose' then
        if coupon.id is null then
          insert into crm.compensation_coupons(complaint_review_id,percent,status,proposed_by,proposed_at,amount_kurus)
            values(review.id,percent_off,'pending',actor.id,instant,current_amount);
        elsif coupon.status='changes' then
          update crm.compensation_coupons set status='pending',proposed_by=actor.id,proposed_at=instant,amount_kurus=current_amount
            where id=coupon.id;
        else raise exception using errcode='23505',message='Compensation already exists'; end if;
      elsif coupon.status='pending' and p_decision in ('approved','rejected','changes') then
        if p_decision='approved' and coupon.amount_kurus is distinct from current_amount then
          raise exception using errcode='23514',message='Compensation amount changed';
        end if;
        update crm.compensation_coupons set status=p_decision,approved_at=case when p_decision='approved' then instant end,
          approved_by=case when p_decision='approved' then actor.id end where id=coupon.id;
      else raise exception using errcode='23514',message='Invalid compensation transition'; end if;
    end if;
  end if;
  insert into crm.audit_logs(staff_id,actor_kind,actor_role,action,target_entity,target_id,request_id,reason,outcome,before_state,after_state)
    values(actor.id,'staff',actor.role,'support_'||p_action,'support_ticket',p_ticket,p_request,trim(p_reason),'success',
      jsonb_build_object('status',ticket.current_status),jsonb_build_object('decision',p_decision));
  return p_request;
end $$;

create function public.sonlokma_publish_suspended(p_unit uuid,p_window uuid,p_request uuid,p_reason text,p_food_safe boolean,p_available boolean)
returns uuid language plpgsql security definer set search_path=''
as $$
declare actor record; unit record; prior record; prior_allocation uuid; instant timestamptz;
begin
  select * into actor from crm.active_staff();
  if actor.role is distinct from 'ADMIN' then raise exception using errcode='42501',message='Access denied'; end if;
  if p_request is null or p_food_safe is distinct from true or p_available is distinct from true
      or coalesce(length(trim(p_reason)),0) not between 5 and 240 then
    raise exception using errcode='22023',message='Operational evidence required';
  end if;
  select * into unit from crm.suspended_package_units where id=p_unit for update;
  if unit.id is null then raise exception using errcode='42501',message='Access denied'; end if;
  select * into prior from crm.audit_logs where request_id=p_request and action='publish_suspended';
  if found then
    if prior.staff_id=actor.id and prior.target_id=p_unit and prior.reason=trim(p_reason)
      and prior.after_state->>'window'=p_window::text then return p_request; end if;
    raise exception using errcode='22023',message='Invalid request identifier';
  end if;
  instant:=clock_timestamp();
  if unit.state not in ('pending','withdrawn') or not exists(
    select 1 from crm.pickup_windows w join crm.packages p on p.business_id=w.business_id
      where w.id=p_window and p.id=unit.package_id and p.archived_at is null
        and w.verified_at<=instant and w.ends_at>instant)
    or not exists(select 1 from crm.contribution_payment_records p join crm.suspended_contributions c on c.id=p.contribution_id
      where c.id=unit.contribution_id and c.mode='live' and p.mode='live' and p.status='paid' and p.external_reference is not null
        and c.unit_contribution_kurus>0 and p.amount_kurus::numeric>=c.unit_contribution_kurus::numeric*unit.ordinal and p.occurred_at<=instant)
    or exists(select 1 from crm.contribution_payment_records p where p.contribution_id=unit.contribution_id
      and p.status in ('refunded','reversed','chargeback') and (p.occurred_at is null or p.occurred_at<=instant)) then
    raise exception using errcode='23514',message='Unit cannot be published';
  end if;
  if unit.state='withdrawn' then
    select id into prior_allocation from crm.suspended_package_allocations where unit_id=p_unit and outcome='no_show'
      order by allocated_at desc limit 1;
    if prior_allocation is null then raise exception using errcode='23514',message='No-show evidence required'; end if;
  end if;
  insert into crm.suspended_package_events(id,contribution_id,unit_id,allocation_id,event_kind,occurred_at,food_safe,available,pickup_window_id,evaluated_at)
    values(p_request,unit.contribution_id,p_unit,prior_allocation,case when prior_allocation is null then 'published' else 'republished' end,
      instant,true,true,p_window,instant);
  update crm.suspended_package_units set state='published',pickup_window_id=p_window where id=p_unit;
  insert into crm.audit_logs(staff_id,actor_kind,actor_role,action,target_entity,target_id,request_id,reason,outcome,before_state,after_state)
    values(actor.id,'staff',actor.role,'publish_suspended','suspended_unit',p_unit,p_request,trim(p_reason),'success',
      jsonb_build_object('state',unit.state),jsonb_build_object('state','published','window',p_window));
  return p_request;
end $$;

revoke all on function public.sonlokma_support_operation(uuid,uuid,text,text,text),
  public.sonlokma_publish_suspended(uuid,uuid,uuid,text,boolean,boolean) from public,anon,authenticated;
grant execute on function public.sonlokma_support_operation(uuid,uuid,text,text,text),
  public.sonlokma_publish_suspended(uuid,uuid,uuid,text,boolean,boolean) to authenticated;
commit;
