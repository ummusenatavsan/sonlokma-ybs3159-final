create table public.student_email_domains (
  domain text primary key check (domain ~ '^[a-z0-9]+([.-][a-z0-9]+)+$'),
  institution_name text not null check (char_length(btrim(institution_name)) between 1 and 180),
  source_url text not null check (source_url like 'https://%')
);

insert into public.student_email_domains (domain, institution_name, source_url)
values ('ogr.bandirma.edu.tr', 'Bandırma Onyedi Eylül Üniversitesi',
  'https://www.bandirma.edu.tr/Content/Web/Yuklemeler/Duyuru/Dosya/75198/be6b428d-6254-397e-c24d-08e732c62c33.pdf#page=2');

alter table public.student_email_domains enable row level security;
revoke all on public.student_email_domains from public, anon, authenticated, service_role;
grant select on public.student_email_domains to anon, authenticated;
create policy student_email_domains_read on public.student_email_domains for select to anon, authenticated using (true);

create function sonlokma_private.has_confirmed_student_email(account_uuid uuid, institution text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    join public.student_email_domains d on d.domain = lower(split_part(u.email, '@', 2))
    where u.id = account_uuid and u.email_confirmed_at is not null and not u.is_anonymous
      and u.email ~ '^[^@[:space:]]+@[^@[:space:]]+$'
      and d.institution_name = institution
  );
$$;
revoke all on function sonlokma_private.has_confirmed_student_email(uuid,text) from public, anon, authenticated, service_role;

create function sonlokma_private.check_student_email_on_profile()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if not sonlokma_private.has_confirmed_student_email(new.profile_id, new.institution_name) then
    raise exception using errcode = '23514', message = 'student_email_domain_mismatch';
  end if;
  return new;
end;
$$;
revoke all on function sonlokma_private.check_student_email_on_profile() from public, anon, authenticated, service_role;
create trigger sonlokma_check_student_email_on_profile
before insert or update of institution_name on public.student_profiles
for each row execute function sonlokma_private.check_student_email_on_profile();

create function sonlokma_private.check_student_email_on_submission()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.student_profiles s where s.profile_id = new.student_id
      and sonlokma_private.has_confirmed_student_email(s.profile_id, s.institution_name)
  ) then
    raise exception using errcode = '23514', message = 'student_email_domain_mismatch';
  end if;
  return new;
end;
$$;
revoke all on function sonlokma_private.check_student_email_on_submission() from public, anon, authenticated, service_role;
create trigger sonlokma_check_student_email_on_submission
before insert on public.verification_requests
for each row when (new.student_id is not null and new.student_status = 'pending')
execute function sonlokma_private.check_student_email_on_submission();
