-- Üyelik, katalogda ürün yayımlama yeterliliğinden bağımsızdır.
alter type public.business_verification_status add value 'restricted';

create function sonlokma_private.business_registration_is_complete(
  owner_uuid uuid, category_uuid uuid, business_name text
)
returns boolean language sql stable set search_path = ''
as $$
  select coalesce(char_length(btrim(business_name, E' \t\r\n')) between 1 and 180, false)
    and exists (
      select 1
      from public.profiles p
      join auth.users u on u.id = p.id
      join public.categories c on c.id = category_uuid and c.slug in ('firin', 'ogun', 'tatli')
      where p.id = owner_uuid and p.role = 'business'
        and char_length(btrim(p.display_name, E' \t\r\n')) between 1 and 120
        and p.terms_version = '2026-12-11' and p.terms_accepted_at is not null
        and u.email is not null and u.email_confirmed_at is not null and not u.is_anonymous
    );
$$;
revoke all on function sonlokma_private.business_registration_is_complete(uuid, uuid, text)
  from public, anon, authenticated, service_role;

create function sonlokma_private.activate_business_on_registration()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if not sonlokma_private.business_registration_is_complete(new.owner_id, new.category_id, new.name) then
    raise exception using errcode = '42501', message = 'business_registration_incomplete';
  end if;

  new.verification_status := 'approved';
  new.qualification_confirmed_at := null;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, previous_status, new_status)
  values (new.owner_id, 'business_membership_activated', 'business_profiles', new.id, null, 'approved');
  return new;
end;
$$;
revoke all on function sonlokma_private.activate_business_on_registration() from public, anon, authenticated, service_role;

create trigger sonlokma_activate_business_on_registration
before insert on public.business_profiles
for each row when (not new.is_demo and new.verification_status = 'pending' and new.owner_id = auth.uid())
execute function sonlokma_private.activate_business_on_registration();

-- Yeni işletme kaydı artık inceleme kuyruğuna alınmaz. Öğrenci tetikleyicisi korunur.
create function sonlokma_private.notify_business_membership_registration()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.notifications (recipient_id, event_type, event_key, title)
  values (new.owner_id, 'business_registered', 'business:' || new.id::text,
    case when new.verification_status = 'approved' then 'İşletme üyeliğiniz etkin' else 'İşletme kaydınız oluşturuldu' end)
  on conflict (recipient_id, event_key) do nothing;
  return new;
end;
$$;
revoke all on function sonlokma_private.notify_business_membership_registration()
  from public, anon, authenticated, service_role;

create or replace trigger sonlokma_business_registered
after insert on public.business_profiles
for each row when (not new.is_demo)
execute function sonlokma_private.notify_business_membership_registration();

-- Eski RPC, istemciler ve servis belirteçleri için erişime kapalı kalır.
revoke all on function public.review_business_account(uuid, integer, public.business_verification_status, text, boolean)
  from public, anon, authenticated, service_role;

create function public.restrict_business_membership(
  business_uuid uuid, expected_revision integer, security_status text, reason text
)
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  business public.business_profiles%rowtype;
  security_reason text := nullif(btrim(reason, E' \t\r\n'), '');
  new_revision integer;
begin
  if not sonlokma_private.is_admin() then
    raise exception using errcode = '42501', message = 'admin_mfa_required';
  end if;
  if security_status is null or security_status not in ('suspended', 'restricted')
      or security_reason is null or char_length(security_reason) > 400 then
    raise exception using errcode = '22023', message = 'invalid_business_security_action';
  end if;

  select * into business from public.business_profiles where id = business_uuid and not is_demo for update;
  if not found or business.decision_revision is distinct from expected_revision
      or not (
        (security_status = 'suspended' and business.verification_status = 'approved')
        or (security_status = 'restricted' and business.verification_status in ('pending', 'approved', 'suspended'))
      ) then
    raise exception using errcode = '23514', message = 'business_security_status_conflict';
  end if;

  update public.business_profiles
  set verification_status = security_status::public.business_verification_status,
    decision_revision = decision_revision + 1, qualification_confirmed_at = null
  where id = business_uuid returning decision_revision into new_revision;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, previous_status, new_status, decision_reason)
  values (auth.uid(), 'business_membership_security_action', 'business_profiles', business_uuid,
    business.verification_status::text, security_status, security_reason);
  return new_revision;
end;
$$;
revoke all on function public.restrict_business_membership(uuid, integer, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.restrict_business_membership(uuid, integer, text, text) to authenticated;
