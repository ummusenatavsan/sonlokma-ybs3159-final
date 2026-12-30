
begin;
alter table crm.campaigns add column owner_staff_id uuid references crm.staff_profiles(id) on delete restrict,
  add column plan jsonb, add column revision integer not null default 0 check(revision>=0);
create index campaigns_owner_scope on crm.campaigns(owner_staff_id,starts_at);

-- One trusted projection per module. Field and record access are independent of BFF calls.
create function public.sonlokma_module_facts(p_area text) returns jsonb
language plpgsql stable security definer set search_path=''
as $$
declare actor record; cutoff timestamptz:=statement_timestamp(); scope uuid[];
  reservation_ids uuid[]; student_ids uuid[]; business_ids uuid[]; volunteer_ids uuid[];
  facts jsonb:='{}'; name text; names text[]; predicate text; payload jsonb; synthetic boolean;
begin
  select * into actor from crm.active_staff();
  if actor.role is null or p_area is null or p_area not in ('students','businesses','reservations','support','suspended','marketing','analytics','overview') then
    raise exception using errcode='42501',message='Access denied';
  end if;
  if actor.role='MARKETING' and p_area<>'marketing' then
    raise exception using errcode='42501',message='Access denied';
  end if;
  if actor.role='SUPPORT' and p_area='marketing' then
    raise exception using errcode='42501',message='Access denied';
  end if;
  select exists(select 1 from crm.source_batches where source_batches.synthetic) into synthetic;
  if synthetic and coalesce(current_setting('sonlokma.isolated_test',true),'')<>'on' then
    raise exception using errcode='22023',message='Synthetic data is isolated';
  end if;
  if actor.role='SUPPORT' then
    select array_agg(t.id),array_agg(t.reservation_id),array_agg(t.student_id),array_agg(t.business_id),array_agg(t.volunteer_id)
      into scope,reservation_ids,student_ids,business_ids,volunteer_ids
      from crm.support_tickets t where t.archived_at is null and crm.can_read_ticket(t.id,actor.id,actor.role);
  end if;
  names:=case p_area
    when 'students' then string_to_array('students,communication_consents,consent_events,packages,reservation_items,reservation_status_events,reservations,student_activity_events,student_verification_events,support_assignments,support_status_events,support_tickets,payment_records,promotion_redemptions',',')
    when 'businesses' then string_to_array('businesses,business_badge_history,business_settlement_items,business_settlements,business_trust_events,compensation_coupons,complaint_reviews,contribution_payment_records,package_contents,package_price_history,packages,payment_records,pickup_windows,reservation_items,reservation_status_events,reservations,support_assignments,support_tickets,suspended_contributions',',')
    when 'reservations' then string_to_array('businesses,campaign_attributions,campaign_events,campaigns,compensation_coupons,complaint_reviews,contribution_payment_records,package_contents,packages,payment_records,pickup_windows,promotion_redemptions,reservation_items,reservation_status_events,reservations,students,support_assignments,support_tickets,suspended_package_allocations,suspended_package_events,suspended_package_units',',')
    when 'support' then string_to_array('business_trust_events,businesses,compensation_coupons,complaint_reviews,reservation_items,reservation_status_events,reservations,satisfaction_responses,students,support_assignments,support_messages,support_sla_commitments,support_sla_policies,support_status_events,support_tickets,volunteers',',')
    when 'suspended' then string_to_array('businesses,contribution_payment_records,packages,pickup_windows,reservation_items,reservation_status_events,reservations,support_assignments,support_tickets,suspended_contributions,suspended_package_allocations,suspended_package_events,suspended_package_units,volunteer_verification_events,volunteers',',')
    when 'marketing' then string_to_array('campaigns,campaign_audiences,campaign_attributions,campaign_costs,campaign_events,communication_consents,consent_events,packages,promotion_codes,promotion_redemptions,reservation_items,reservation_status_events,reservations,students,payment_records',',')
    when 'overview' then string_to_array('packages,reservations,reservation_items,reservation_status_events,payment_records,support_tickets,support_status_events,support_assignments,support_sla_commitments,support_messages,contribution_payment_records,suspended_package_units,suspended_package_events,suspended_package_allocations',',')
    when 'analytics' then string_to_array('businesses,packages,students,student_verification_events,reservations,reservation_items,reservation_status_events,payment_records,promotion_redemptions,promotion_codes,campaigns,campaign_audiences,campaign_attributions,campaign_costs,campaign_events,communication_consents,consent_events,suspended_contributions,contribution_payment_records,suspended_package_units,suspended_package_events,suspended_package_allocations,volunteer_verification_events,volunteers,support_tickets,support_assignments,support_messages,support_status_events,support_sla_commitments,support_sla_policies,satisfaction_responses,complaint_reviews,business_trust_events,compensation_coupons',',')
  end;
  foreach name in array names loop
    predicate:='true';
    if actor.role='MARKETING' then
      predicate:=case name when 'campaigns' then 'r.owner_staff_id=$6' when 'packages' then 'true' else 'false' end;
    end if;
    if actor.role='SUPPORT' then
      predicate:=case
        when name='support_tickets' then 'r.id=any($1)'
        when name in ('support_assignments','support_messages','support_status_events','support_sla_commitments','satisfaction_responses','complaint_reviews') then 'r.ticket_id=any($1)'
        when name='compensation_coupons' then 'exists(select 1 from crm.complaint_reviews c where c.id=r.complaint_review_id and c.ticket_id=any($1))'
        when name='reservations' then 'r.id=any($2)'
        when name in ('reservation_items','reservation_status_events') then 'r.reservation_id=any($2)'
        when name='students' then 'r.id=any($3)'
        when name='businesses' then 'r.id=any($4) or exists(select 1 from crm.reservations b where b.id=any($2) and b.business_id=r.id)'
        when name='volunteers' then 'r.id=any($5)'
        when name='suspended_package_allocations' then 'exists(select 1 from crm.reservation_items i where i.id=r.reservation_item_id and i.reservation_id=any($2))'
        when name='suspended_package_units' then 'exists(select 1 from crm.suspended_package_allocations a join crm.reservation_items i on i.id=a.reservation_item_id where a.unit_id=r.id and i.reservation_id=any($2))'
        when name='suspended_package_events' then 'exists(select 1 from crm.suspended_package_allocations a join crm.reservation_items i on i.id=a.reservation_item_id where a.id=r.allocation_id and i.reservation_id=any($2))'
        when name='suspended_contributions' then 'exists(select 1 from crm.suspended_package_units u join crm.suspended_package_allocations a on a.unit_id=u.id join crm.reservation_items i on i.id=a.reservation_item_id where u.contribution_id=r.id and i.reservation_id=any($2))'
        when name in ('support_sla_policies','packages','package_contents','pickup_windows') then 'true'
        else 'false'
      end;
    end if;
    -- Materialize a bounded page before checking its size. Overflow fails without returning partial metrics.
    execute format('select coalesce(jsonb_agg(to_jsonb(r) - array[''auth_user_id'',''email'',''contact_phone'',''address'',''external_reference'',''evidence_ref'']),''[]'')
        from (select r.* from crm.%I r where %s order by r.id limit 40001) r',name,predicate)
      into payload using scope,reservation_ids,student_ids,business_ids,volunteer_ids,actor.id;
    if jsonb_array_length(payload)>40000 then raise exception using errcode='54000',message='Projection limit exceeded'; end if;
    if actor.role='SUPPORT' and name='reservation_items' then
      select coalesce(jsonb_agg(value - array['unit_price_kurus','source_unit_price_kurus','reference_unit_price_kurus']),'[]') into payload from jsonb_array_elements(payload);
    end if;
    if actor.role='SUPPORT' and name='volunteers' then
      select coalesce(jsonb_agg(jsonb_build_object('id',value->'id')),'[]') into payload from jsonb_array_elements(payload);
    end if;
    if actor.role='SUPPORT' and name='suspended_contributions' then
      select coalesce(jsonb_agg(value - array['volunteer_id','unit_contribution_kurus']),'[]') into payload from jsonb_array_elements(payload);
    end if;
    if actor.role='ADMIN' and name='payment_records' then
      select coalesce(jsonb_agg(j.value||jsonb_build_object('proof_present',p.external_reference is not null)),'[]')
        into payload from jsonb_array_elements(payload) j join crm.payment_records p on p.id=(j.value->>'id')::uuid;
    end if;
    if not synthetic and name='contribution_payment_records' then
      select coalesce(jsonb_agg(j.value),'[]') into payload from jsonb_array_elements(payload) j
        join crm.contribution_payment_records p on p.id=(j.value->>'id')::uuid
        where p.mode='live' and p.status='paid' and p.external_reference is not null;
    end if;
    if p_area in ('overview','analytics') and name='support_messages' then
      select coalesce(jsonb_agg(value-'message'),'[]') into payload from jsonb_array_elements(payload);
    end if;
    if p_area='analytics' and name in ('students','volunteers') then
      select coalesce(jsonb_agg(value-'display_name'),'[]') into payload from jsonb_array_elements(payload);
    end if;
    facts:=facts||jsonb_build_object(name,payload);
  end loop;
  if actor.role='ADMIN' then
    facts:=facts||jsonb_build_object('staff_profiles',coalesce((
      select jsonb_agg(jsonb_build_object('id',p.id,'display_name',p.display_name,'active',p.active,
        'role',r.code)) from crm.staff_profiles p join crm.staff_roles m on m.staff_id=p.id join crm.roles r on r.id=m.role_id
      where p.archived_at is null and m.revoked_at is null and m.effective_at<=cutoff),'[]'));
  end if;
  if pg_column_size(facts)>12000000 then raise exception using errcode='54000',message='Projection limit exceeded'; end if;
  return jsonb_build_object('asOf',case when synthetic then '2026-12-24 09:00:00+00'::timestamptz else cutoff end,'tables',facts,'synthetic',synthetic);
end $$;
revoke all on function public.sonlokma_module_facts(text) from public,anon,authenticated;
grant execute on function public.sonlokma_module_facts(text) to authenticated;
commit;
