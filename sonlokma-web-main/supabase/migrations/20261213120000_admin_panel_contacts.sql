-- Auth e-postalarını herkese açık profil alanlarına kopyalamadan gösterir.
create function public.admin_panel_contacts(account_ids uuid[], account_role public.sonlokma_role)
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
  where u.id = any(account_ids) and u.email_confirmed_at is not null and not u.is_anonymous
    and case account_role
      when 'student' then sonlokma_private.has_confirmed_student_email(u.id, s.institution_name)
      when 'business' then exists (select 1 from public.business_profiles b where b.owner_id = u.id and not b.is_demo)
      else false
    end;
end;
$$;

revoke all on function public.admin_panel_contacts(uuid[], public.sonlokma_role) from public, anon, authenticated, service_role;
grant execute on function public.admin_panel_contacts(uuid[], public.sonlokma_role) to authenticated;
