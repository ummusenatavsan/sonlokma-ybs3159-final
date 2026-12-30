-- Aşama 04. Yazma yetkisi verilmez. Birden çok satırlı iş akışları servis transaction'ında.
begin;

create function crm.check_attribution_evidence() returns trigger
language plpgsql set search_path = pg_catalog, crm as $$
declare touch crm.campaign_events%rowtype;
declare campaign crm.campaigns%rowtype;
declare booking crm.reservations%rowtype;
declare effective_consent uuid;
declare delivered timestamptz;
begin
  select * into strict booking from crm.reservations where id=new.reservation_id for update;
  select * into strict touch from crm.campaign_events where id=new.touch_event_id;
  select * into strict campaign from crm.campaigns where id=touch.campaign_id;
  select ce.id into effective_consent
  from crm.communication_consents c join crm.consent_events ce on ce.consent_id=c.id
  where c.student_id=booking.student_id and c.channel=campaign.channel
    and ce.occurred_at<=touch.occurred_at
  order by ce.occurred_at desc, ce.id desc limit 1;
  select max(occurred_at) into delivered from crm.reservation_status_events
  where reservation_id=booking.id and status='delivered';
  if booking.kind <> 'standard' or booking.current_status <> 'delivered'
    or touch.student_id is distinct from booking.student_id
    or touch.kind not in ('reached','clicked','opened')
    or nullif(btrim(touch.evidence_ref),'') is null
    or touch.occurred_at not between campaign.starts_at and campaign.ends_at
    or booking.booked_at not between touch.occurred_at and campaign.ends_at
    or delivered is null or delivered < booking.booked_at
    or delivered > touch.occurred_at + interval '168 hours'
    or new.attributed_at < delivered
    or effective_consent is distinct from new.consent_event_id
    or not exists (select from crm.consent_events where id=effective_consent and status='granted')
    or not exists (
      select from crm.reservation_items where reservation_id=booking.id
        and delivered_quantity>0 and unit_price_kurus>0
    ) then
    raise exception 'Eligible paid delivery, consent, and touch evidence required' using errcode='23514';
  end if;
  return new;
end $$;

create trigger campaign_attribution_requires_evidence
before insert or update on crm.campaign_attributions
for each row execute function crm.check_attribution_evidence();

create function crm.check_republished_unit() returns trigger
language plpgsql set search_path = pg_catalog, crm as $$
begin
  if new.event_kind='republished' and not exists (
    select from crm.suspended_package_allocations a
    join crm.suspended_package_units u on u.id=a.unit_id
    join crm.packages p on p.id=u.package_id
    join crm.pickup_windows w on w.id=new.pickup_window_id and w.business_id=p.business_id
    where a.id=new.allocation_id and u.id=new.unit_id and u.contribution_id=new.contribution_id
      and a.outcome='no_show' and a.ended_at<=new.evaluated_at
      and w.verified_at<=new.evaluated_at and new.evaluated_at<w.ends_at
      and new.occurred_at>=new.evaluated_at and new.occurred_at<w.ends_at
      and not exists (select from crm.suspended_package_allocations current_allocation
                      where current_allocation.unit_id=u.id
                        and (current_allocation.ended_at is null or current_allocation.outcome='delivered'))
  ) then
    raise exception 'No-show with eligible unit and window required for republication' using errcode='23514';
  end if;
  return new;
end $$;

create trigger suspended_unit_republication_requires_evidence
before insert or update on crm.suspended_package_events
for each row execute function crm.check_republished_unit();

revoke execute on function crm.check_attribution_evidence(), crm.check_republished_unit() from public;
commit;
