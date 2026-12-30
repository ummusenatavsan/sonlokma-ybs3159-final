alter table public.profiles
  add column terms_version text,
  add column terms_accepted_at timestamptz,
  add constraint profiles_terms_acceptance_pair check (
    (terms_version is null) = (terms_accepted_at is null)
    and (terms_version is null or terms_version ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
  );

-- Hesap seçimi yalnız ilk kayıtta kullanılır. Yetki ve doğrulama durumu profilden okunur.
create function public.complete_account_registration(
  account_type text,
  full_name text,
  accepted_terms_version text,
  institution text default null,
  business_name text default null,
  business_category text default null
)
returns public.sonlokma_role
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  requested_role public.sonlokma_role;
  stored_role public.sonlokma_role;
  applicant_name text := nullif(btrim(full_name, E' \t\r\n'), '');
  school_name text := nullif(btrim(institution, E' \t\r\n'), '');
  shop_name text := nullif(btrim(business_name, E' \t\r\n'), '');
  shop_category_id uuid;
begin
  if caller_id is null or not exists (
    select 1 from auth.users
    where id = caller_id and email is not null and email_confirmed_at is not null
      and not is_anonymous
  ) then
    raise exception using errcode = '42501', message = 'email_verification_required';
  end if;

  if account_type is null or account_type not in ('student', 'business') then
    raise exception using errcode = '22023', message = 'invalid_account_type';
  end if;
  requested_role := account_type::public.sonlokma_role;

  if accepted_terms_version is distinct from '2026-12-11' then
    raise exception using errcode = '22023', message = 'current_terms_acceptance_required';
  end if;
  if applicant_name is null or char_length(applicant_name) > 120 then
    raise exception using errcode = '22023', message = 'invalid_name';
  end if;

  if requested_role = 'student' then
    if school_name is null or char_length(school_name) > 180
       or shop_name is not null or business_category is not null then
      raise exception using errcode = '22023', message = 'invalid_student_details';
    end if;
  else
    select id into shop_category_id
    from public.categories
    where slug = business_category and slug in ('firin', 'ogun', 'tatli');
    if shop_name is null or char_length(shop_name) > 180
       or shop_category_id is null or school_name is not null then
      raise exception using errcode = '22023', message = 'invalid_business_details';
    end if;
  end if;

  insert into public.profiles (id, role, display_name, terms_version, terms_accepted_at)
  values (caller_id, requested_role, applicant_name, accepted_terms_version, statement_timestamp())
  on conflict (id) do nothing
  returning role into stored_role;

  if not found then
    select role into strict stored_role from public.profiles where id = caller_id;
    if stored_role is distinct from requested_role then
      raise exception using errcode = '42501', message = 'account_type_already_assigned';
    end if;
    return stored_role;
  end if;

  if requested_role = 'student' then
    insert into public.student_profiles (profile_id, institution_name)
    values (caller_id, school_name);
  else
    insert into public.business_profiles (owner_id, category_id, name)
    values (caller_id, shop_category_id, shop_name);
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id)
  values (caller_id, 'registration_completed', 'profiles', caller_id);
  return stored_role;
end;
$$;

revoke all on function public.complete_account_registration(text, text, text, text, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.complete_account_registration(text, text, text, text, text, text)
  to authenticated;
