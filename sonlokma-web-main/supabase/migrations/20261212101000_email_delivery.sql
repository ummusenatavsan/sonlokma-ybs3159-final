alter table public.email_events
  add column lease_token uuid,
  add column lease_until timestamptz,
  add column first_attempt_at timestamptz,
  add column send_payload jsonb,
  add column attempt_limit integer not null default 4 check (attempt_limit between 4 and 6);

create function public.claim_email_event(only_event uuid default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  job public.email_events%rowtype;
  source jsonb;
begin
  update public.email_events set send_payload = null
  where (only_event is null or id = only_event) and status = 'failed' and send_payload is not null
    and first_attempt_at <= now() - interval '23 hours';

  update public.email_events
  set status = 'failed', last_error = 'retry_window_closed',
    next_retry_at = null, lease_token = null, lease_until = null, send_payload = null
  where (only_event is null or id = only_event)
    and ((status = 'processing' and lease_until <= now()) or status = 'pending')
    and (attempts >= attempt_limit or first_attempt_at <= now() - interval '23 hours');

  select * into job from public.email_events
  where (only_event is null or id = only_event)
    and ((status = 'pending' and next_retry_at <= now()) or (status = 'processing' and lease_until <= now()))
  order by coalesce(next_retry_at, lease_until), id
  limit 1 for update skip locked;
  if not found then return null; end if;
  update public.email_events
  set status = 'processing', attempts = attempts + 1, lease_token = gen_random_uuid(),
    lease_until = now() + interval '2 minutes', first_attempt_at = coalesce(first_attempt_at, now()),
    next_retry_at = null where id = job.id returning * into job;

  select jsonb_build_object('name', p.display_name, 'institution', s.institution_name,
    'business', b.name, 'category', c.name, 'request_id', job.related_request_id,
    'email_verified', u.email_confirmed_at is not null,
    'email', case when u.email_confirmed_at is not null and not u.is_anonymous then u.email end)
  into source from public.profiles p join auth.users u on u.id = p.id
  left join public.student_profiles s on s.profile_id = p.id
  left join public.business_profiles b on b.id = job.related_business_id
  left join public.categories c on c.id = b.category_id
  where p.id = job.related_user_id;

  return jsonb_build_object('id', job.id, 'lease', job.lease_token, 'key', job.idempotency_key,
    'event', job.event_type, 'created_at', job.created_at, 'payload', job.send_payload, 'source', source);
end;
$$;

create function public.prepare_email_event(event_id uuid, token uuid, payload jsonb)
returns boolean language sql security definer set search_path = ''
as $$
  with saved as (
    update public.email_events set send_payload = coalesce(send_payload, payload),
      recipient_email = coalesce(recipient_email, payload ->> 'to')
    where id = event_id and status = 'processing' and lease_token = token and lease_until > now()
      and (send_payload is null or send_payload = payload)
    returning 1
  ) select exists (select 1 from saved);
$$;

create function public.finish_email_event(event_id uuid, token uuid, outcome text, message_id text default null)
returns boolean language sql security definer set search_path = ''
as $$
  with saved as (
    update public.email_events
    set status = case when outcome = 'accepted' then 'sent'
        when outcome = 'temporary' and attempts < attempt_limit
          and now() + interval '1 hour' < first_attempt_at + interval '23 hours' then 'pending'
        else 'failed' end,
      provider_message_id = case when outcome = 'accepted' then message_id end,
      sent_at = case when outcome = 'accepted' then now() end,
      next_retry_at = case when outcome = 'temporary' and attempts < attempt_limit
          and now() + interval '1 hour' < first_attempt_at + interval '23 hours'
        then now() + make_interval(mins => (5 * power(2, attempts - 1))::integer) end,
      last_error = case when outcome <> 'accepted' then outcome end,
      send_payload = case when outcome in ('accepted','recipient_unavailable','configuration_changed') then null
        else send_payload end,
      lease_token = null, lease_until = null
    where id = event_id and status = 'processing' and lease_token = token and lease_until > now()
      and outcome in ('accepted','temporary','provider_rejected','recipient_unavailable','configuration_changed')
      and (outcome <> 'accepted' or nullif(btrim(message_id), '') is not null)
    returning 1
  ) select exists (select 1 from saved);
$$;

create function public.record_email_delivery(message_id text, delivery_status text)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if delivery_status not in ('delivered','bounced') then return false; end if;
  update public.email_events set status = delivery_status
  where provider_message_id = message_id
    and (status = 'sent' or (status = 'delivered' and delivery_status = 'bounced'));
  return exists (select 1 from public.email_events where provider_message_id = message_id);
end;
$$;

create function public.admin_email_history(event_filter text, date_from timestamptz, date_until timestamptz,
  page_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not sonlokma_private.is_admin() then
    raise exception using errcode = '42501', message = 'admin_mfa_required';
  end if;
  return (
    with filtered as (
      select id, event_type, status, attempts, created_at, sent_at, last_error, next_retry_at,
        status = 'failed' and last_error in ('temporary','provider_rejected')
          and attempts < 6 and first_attempt_at > now() - interval '23 hours' as can_retry
      from public.email_events
      where (event_filter is null or event_type = event_filter)
        and (date_from is null or created_at >= date_from) and (date_until is null or created_at < date_until)
    )
    select jsonb_build_object(
      'total', count(*),
      'waiting', count(*) filter (where status in ('pending','processing')),
      'successful', count(*) filter (where status in ('sent','delivered')),
      'failed', count(*) filter (where status in ('failed','bounced')),
      'rows', coalesce((
        select jsonb_agg(to_jsonb(entry) order by entry.created_at desc, entry.id desc)
        from (select * from filtered order by created_at desc, id desc
          limit 25 offset greatest(page_offset,0)) entry
      ), '[]'::jsonb)
    ) from filtered
  );
end;
$$;

create function public.admin_retry_email(event_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if not sonlokma_private.is_admin() then
    raise exception using errcode = '42501', message = 'admin_mfa_required';
  end if;
  update public.email_events set status = 'pending', next_retry_at = now(), attempt_limit = greatest(attempt_limit, attempts + 1)
  where id = event_id and status = 'failed' and last_error in ('temporary','provider_rejected')
    and attempts < 6 and first_attempt_at > now() - interval '23 hours';
  if not found then return false; end if;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, previous_status, new_status)
  values (auth.uid(), 'email_retry_requested', 'email_events', event_id, 'failed', 'pending');
  return true;
end;
$$;

revoke update on public.email_events from service_role;
revoke all on function public.claim_email_event(uuid), public.prepare_email_event(uuid,uuid,jsonb),
  public.finish_email_event(uuid,uuid,text,text), public.record_email_delivery(text,text),
  public.admin_email_history(text,timestamptz,timestamptz,integer), public.admin_retry_email(uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.claim_email_event(uuid), public.prepare_email_event(uuid,uuid,jsonb),
  public.finish_email_event(uuid,uuid,text,text), public.record_email_delivery(text,text) to service_role;
grant execute on function public.admin_email_history(text,timestamptz,timestamptz,integer),
  public.admin_retry_email(uuid) to authenticated;

create function public.mark_notification_read(notification_uuid uuid)
returns boolean language sql security definer set search_path = ''
as $$
  with changed as (
    update public.notifications set read_at = coalesce(read_at, greatest(now(), created_at))
    where id = notification_uuid and recipient_id = auth.uid()
    returning 1
  ) select exists (select 1 from changed);
$$;
revoke all on function public.mark_notification_read(uuid) from public, anon, authenticated, service_role;
grant execute on function public.mark_notification_read(uuid) to authenticated;
