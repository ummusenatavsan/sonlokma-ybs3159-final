-- Aşama 04 taslağı. Durum geçişleri ve tahsis yazma yetkisi servis sözleşmesine tabidir.
begin;

create function crm.check_reservation_items() returns trigger
language plpgsql set search_path = pg_catalog, crm as $$
declare rid uuid;
declare ids uuid[];
declare r crm.reservations%rowtype;
begin
  if tg_table_name = 'reservations' then
    ids := array[new.id];
  elsif tg_op = 'DELETE' then
    ids := array[old.reservation_id];
  elsif tg_op = 'UPDATE' then
    ids := array[old.reservation_id,new.reservation_id];
  else
    ids := array[new.reservation_id];
  end if;
  foreach rid in array ids loop
    select * into r from crm.reservations where id=rid for update;
    if found and not exists (select from crm.reservation_items where reservation_id=rid) then
      raise exception 'Reservation % requires an item', rid using errcode='23514';
    end if;
    if found and (
      (r.current_status='delivered' and not exists (
        select from crm.reservation_items where reservation_id=rid and delivered_quantity>0))
      or (r.current_status<>'delivered' and exists (
        select from crm.reservation_items where reservation_id=rid and delivered_quantity>0))
    ) then
      raise exception 'Delivered quantity and reservation status disagree' using errcode='23514';
    end if;
  end loop;
  return null;
end $$;

create constraint trigger reservation_header_has_items
after insert or update on crm.reservations deferrable initially deferred
for each row execute function crm.check_reservation_items();

create constraint trigger reservation_item_status_consistent
after insert or update or delete on crm.reservation_items deferrable initially deferred
for each row execute function crm.check_reservation_items();

create function crm.check_trust_event() returns trigger
language plpgsql set search_path = pg_catalog, crm as $$
declare review crm.complaint_reviews%rowtype;
begin
  select * into strict review from crm.complaint_reviews where id=new.complaint_review_id for update;
  if new.event_kind='deduction' and review.status <> 'verified' then
    raise exception 'Verified incident is required' using errcode='23514';
  end if;
  if new.event_kind='reversal' and (review.status <> 'reversed' or not exists (
    select from crm.business_trust_events
    where complaint_review_id=new.complaint_review_id and event_kind='deduction' and delta=-new.delta
  )) then
    raise exception 'Reversal requires a matching deduction' using errcode='23514';
  end if;
  return new;
end $$;

create trigger trust_review_required before insert or update on crm.business_trust_events
for each row execute function crm.check_trust_event();

create function crm.check_coupon_review() returns trigger
language plpgsql set search_path = pg_catalog, crm as $$
declare review_status text;
begin
  select status into strict review_status from crm.complaint_reviews where id=new.complaint_review_id for update;
  if new.status='approved' and review_status <> 'verified' then
    raise exception 'Verified incident is required for approval' using errcode='23514';
  end if;
  return new;
end $$;
create trigger coupon_review_required before insert or update on crm.compensation_coupons
for each row execute function crm.check_coupon_review();

create view crm.reservation_item_facts with (security_invoker=true) as
select i.id as item_id, r.id as reservation_id, r.student_id, r.business_id, i.package_id,
       p.category, r.kind, r.current_status, r.booked_at,
       e.delivered_at, i.ordered_quantity, i.delivered_quantity,
       i.unit_price_kurus, i.reference_unit_price_kurus, i.reference_price_verified_at
from crm.reservations r
join crm.reservation_items i on i.reservation_id=r.id
join crm.packages p on p.id=i.package_id
left join lateral (
  select occurred_at as delivered_at from crm.reservation_status_events
  where reservation_id=r.id and status='delivered' and occurred_at is not null
  order by occurred_at desc, id desc limit 1
) e on true;

create view crm.standard_delivered_sales with (security_invoker=true) as
select reservation_id, student_id, business_id, delivered_at,
       sum(unit_price_kurus::numeric * delivered_quantity) as gross_kurus
from crm.reservation_item_facts
where kind='standard' and current_status='delivered' and delivered_at is not null
  and delivered_quantity>0 and unit_price_kurus>0
group by reservation_id, student_id, business_id, delivered_at;

revoke all on crm.reservation_item_facts, crm.standard_delivered_sales from public;
revoke execute on function crm.check_reservation_items(), crm.check_trust_event(), crm.check_coupon_review() from public;
commit;
