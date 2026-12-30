-- Migration dışında çalıştırılır. Boş liste güvenli biçimde hata verir.
do $$
declare
  selected_businesses uuid[] := array[]::uuid[];
  updated_count integer;
begin
  if cardinality(selected_businesses) not between 1 and 25
      or cardinality(selected_businesses) <> (select count(distinct id) from unnest(selected_businesses) chosen(id)) then
    raise exception 'business_backfill_requires_distinct_selected_ids';
  end if;

  with eligible as (
    select b.id
    from public.business_profiles b
    where b.id = any(selected_businesses) and not b.is_demo and b.verification_status = 'pending'
      and b.decision_revision = 0 and b.qualification_confirmed_at is null
      and sonlokma_private.business_registration_is_complete(b.owner_id, b.category_id, b.name)
      and not exists (
        select 1 from public.audit_logs a
        where a.entity_type = 'business_profiles' and a.entity_id = b.id
          and a.new_status in ('rejected', 'suspended', 'restricted')
      )
    order by b.id
    for update of b
  ), changed as (
    update public.business_profiles b
    set verification_status = 'approved'
    from eligible e where b.id = e.id
    returning b.id
  )
  insert into public.audit_logs (action, entity_type, entity_id, previous_status, new_status)
  select 'business_membership_backfill', 'business_profiles', id, 'pending', 'approved' from changed;

  get diagnostics updated_count = row_count;
  if updated_count <> cardinality(selected_businesses) then
    raise exception 'business_backfill_selection_not_eligible';
  end if;
end;
$$;
