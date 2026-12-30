-- Yalnız geçişten sonraki başarılı üyelikler. Eski olaylar gönderime açılmaz.
alter table public.email_events add column gmail_welcome boolean not null default false;
create unique index email_one_welcome_per_member on public.email_events(related_user_id)
  where gmail_welcome;

create or replace function sonlokma_private.enqueue_notification_email()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.event_type not in ('student_registered','business_registered') then return new; end if;
  insert into public.email_events(notification_id, event_type, related_user_id, related_business_id,
    recipient_email, gmail_welcome)
  select new.id, new.event_type, u.id, b.id, u.email, true
  from auth.users u join public.profiles p on p.id = u.id
  left join public.business_profiles b on b.owner_id = u.id and not b.is_demo
    and new.event_key = 'business:' || b.id::text
  where u.id = new.recipient_id and not u.is_anonymous and u.email is not null
    and ((new.event_type = 'business_registered' and p.role = 'business' and b.id is not null)
      or (new.event_type = 'student_registered' and p.role = 'student'
        and new.event_key = 'student:' || u.id::text
        and exists(select 1 from public.student_profiles s where s.profile_id = u.id)))
  on conflict do nothing;
  return new;
end;
$$;

-- SMTP'de teslim belirsizse otomatik ikinci deneme yapılmaz.
create function public.claim_gmail_welcome(only_event uuid default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  selected_id uuid;
  recipient text;
  job jsonb;
begin
  update public.email_events set status='failed', last_error='smtp_unknown',
    lease_token=null, lease_until=null, next_retry_at=null, send_payload=null
    where gmail_welcome and status='processing' and lease_until <= now()
      and (only_event is null or id=only_event);
  select id, recipient_email into selected_id, recipient from public.email_events
    where gmail_welcome and status='pending' and next_retry_at <= now()
      and (only_event is null or id=only_event)
    order by next_retry_at, id limit 1 for update skip locked;
  if not found then return null; end if;
  job := public.claim_email_event(selected_id);
  if job is null then return null; end if;
  if recipient is null or recipient is distinct from job #>> '{source,email}' then
    perform public.finish_email_event(selected_id, (job->>'lease')::uuid, 'recipient_unavailable');
    return null;
  end if;
  -- Otomatik Auth onayı adres sahipliği kanıtı değildir.
  return jsonb_build_object('id', selected_id, 'lease', job->>'lease', 'key', job->>'key',
    'event', job->>'event', 'email', recipient);
end;
$$;
revoke all on function public.claim_gmail_welcome(uuid) from public, anon, authenticated;
grant execute on function public.claim_gmail_welcome(uuid) to service_role;

-- E-posta alan adı üyelikte biçim kontrolüdür. Otomatik onay sahiplik kanıtı değildir.
-- Önceden doğrulanmış hesaplar adres değişince bu kanıtı kaybeder.
create table sonlokma_private.verified_mailboxes (
  account_id uuid primary key references auth.users(id) on delete cascade
);
revoke all on sonlokma_private.verified_mailboxes from public, anon, authenticated, service_role;
alter table sonlokma_private.verified_mailboxes enable row level security;
insert into sonlokma_private.verified_mailboxes
select id from auth.users where email_confirmed_at is not null and email is not null and not is_anonymous;

create function sonlokma_private.invalidate_mailbox()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from sonlokma_private.verified_mailboxes where account_id = new.id;
  return new;
end;
$$;
revoke all on function sonlokma_private.invalidate_mailbox() from public, anon, authenticated, service_role;
create trigger sonlokma_invalidate_mailbox after update of email, email_confirmed_at on auth.users
for each row when (old.email is distinct from new.email or new.email_confirmed_at is null)
execute function sonlokma_private.invalidate_mailbox();

-- Sadece kayıt ve yönetici iletişim görünümü için alan adı eşleşmesi.
create function sonlokma_private.matches_student_domain(account_uuid uuid, institution text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u
    join public.student_email_domains d on d.domain = lower(split_part(u.email, '@', 2))
    where u.id = account_uuid and not u.is_anonymous
      and u.email ~ '^[^@[:space:]]+@[^@[:space:]]+$' and d.institution_name = institution
  );
$$;
revoke all on function sonlokma_private.matches_student_domain(uuid,text) from public, anon, authenticated, service_role;
create or replace function sonlokma_private.check_student_email_on_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not sonlokma_private.matches_student_domain(new.profile_id, new.institution_name) then
    raise exception using errcode = '23514', message = 'student_email_domain_mismatch';
  end if;
  return new;
end;
$$;

-- Belge gönderimi ve incelemesi için yalnızca adres biçimi yeterli değildir.
create or replace function sonlokma_private.has_confirmed_student_email(account_uuid uuid, institution text)
returns boolean language sql stable security definer set search_path = '' as $$
  select sonlokma_private.matches_student_domain(account_uuid, institution)
    and exists (select 1 from sonlokma_private.verified_mailboxes where account_id=account_uuid);
$$;

-- Üyelik ürün yayımlama yetkisi vermez.
create or replace function sonlokma_private.is_approved_business(business_uuid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.business_profiles b
    join sonlokma_private.verified_mailboxes m on m.account_id=b.owner_id
    where b.id=business_uuid and not b.is_demo and b.verification_status='approved'
      and b.qualification_confirmed_at is not null
  );
$$;
revoke execute on function public.claim_email_event(uuid), public.prepare_email_event(uuid,uuid,jsonb),
  public.record_email_delivery(text,text) from service_role;
create or replace function sonlokma_private.check_product_publication()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.is_published then
    perform 1 from public.business_profiles
    where id = new.business_id and verification_status = 'approved'
      and sonlokma_private.is_approved_business(new.business_id)
    for share;
    if not found then
      raise exception using errcode = '23514', message = 'business_publication_not_allowed';
    end if;
  end if;
  return new;
end;
$$;
-- Auth e-postalarını herkese açık profil alanlarına kopyalamadan gösterir.
create or replace function public.admin_panel_contacts(account_ids uuid[], account_role public.sonlokma_role)
returns table (profile_id uuid, email text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not sonlokma_private.is_admin() then
    raise exception using errcode = '42501', message = 'admin_mfa_required';
  end if;

  if account_role is null or account_role not in ('student', 'business')
      or coalesce(cardinality(account_ids), 0) not between 1 and 25 then
    raise exception using errcode = '22023', message = 'invalid_contact_selection';
  end if;

  return query
  select u.id, u.email::text
  from auth.users u
  join public.profiles p on p.id = u.id and p.role = account_role
  left join public.student_profiles s on s.profile_id = p.id
  where u.id = any(account_ids) and u.email is not null and not u.is_anonymous
    and case account_role
      when 'student' then sonlokma_private.matches_student_domain(u.id, s.institution_name)
      when 'business' then exists (select 1 from public.business_profiles b where b.owner_id = u.id and not b.is_demo)
      else false
    end;
end;
$$;

revoke all on function public.admin_panel_contacts(uuid[], public.sonlokma_role) from public, anon, authenticated, service_role;
grant execute on function public.admin_panel_contacts(uuid[], public.sonlokma_role) to authenticated;
