create table public.email_events (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null unique references public.notifications(id) on delete cascade,
  event_type text not null check (event_type in (
    'student_registered', 'business_registered', 'verification_submitted',
    'verification_approved', 'verification_rejected', 'verification_resubmit_required',
    'business_approved', 'business_rejected', 'business_suspended'
  )),
  related_user_id uuid not null references public.profiles(id) on delete cascade,
  related_request_id uuid references public.verification_requests(id) on delete cascade,
  related_business_id uuid references public.business_profiles(id) on delete cascade,
  recipient_email text,
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'sent', 'failed', 'delivered', 'bounced')),
  attempts integer not null default 0 check (attempts >= 0),
  provider_message_id text unique,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  last_error text,
  next_retry_at timestamptz default now(),
  idempotency_key uuid not null unique default gen_random_uuid(),
  check (status not in ('sent', 'delivered', 'bounced')
    or (sent_at is not null and provider_message_id is not null))
);

create index email_events_work_idx on public.email_events (next_retry_at, id)
  where status = 'pending';
create index email_events_user_idx on public.email_events (related_user_id);
create index email_events_request_idx on public.email_events (related_request_id);
create index email_events_business_idx on public.email_events (related_business_id);

alter table public.email_events enable row level security;
revoke all on public.email_events from public, anon, authenticated, service_role;
grant select, update on public.email_events to service_role;

create function sonlokma_private.enqueue_notification_email()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  request_uuid uuid;
  business_uuid uuid;
begin
  -- E-posta adresi ve mesaj, gönderim işçisi tarafından güvenilir kayıtlardan alınır.
  case new.event_type
    when 'student_registered' then
      null;
    when 'verification_submitted', 'verification_approved', 'verification_rejected', 'verification_resubmit_required' then
      select id into request_uuid from public.verification_requests
      where student_id = new.recipient_id and id::text = split_part(new.event_key, ':', 1);
      if not found then return new; end if;
    when 'business_registered', 'business_approved', 'business_rejected', 'business_suspended' then
      select id into business_uuid from public.business_profiles
      where owner_id = new.recipient_id and not is_demo
        and id::text = case when new.event_type = 'business_registered'
          then split_part(new.event_key, ':', 2) else split_part(new.event_key, ':', 1) end;
      if not found then return new; end if;
    else
      return new;
  end case;

  insert into public.email_events (
    notification_id, event_type, related_user_id, related_request_id, related_business_id
  ) values (new.id, new.event_type, new.recipient_id, request_uuid, business_uuid)
  on conflict (notification_id) do nothing;
  return new;
end;
$$;
revoke all on function sonlokma_private.enqueue_notification_email() from public, anon, authenticated, service_role;

create trigger sonlokma_enqueue_notification_email after insert on public.notifications
for each row execute function sonlokma_private.enqueue_notification_email();

create function sonlokma_private.notify_business_suspension()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.notifications (recipient_id, event_type, event_key, title)
  values (new.owner_id, 'business_suspended', new.id::text || ':' || new.decision_revision::text,
    'İşletme hesabınız askıya alındı')
  on conflict (recipient_id, event_key) do nothing;
  return new;
end;
$$;
revoke all on function sonlokma_private.notify_business_suspension() from public, anon, authenticated, service_role;

create trigger sonlokma_notify_business_suspension
after update of verification_status on public.business_profiles
for each row when (not new.is_demo and old.verification_status is distinct from new.verification_status
  and new.verification_status = 'suspended' and new.decision_revision = old.decision_revision + 1)
execute function sonlokma_private.notify_business_suspension();
