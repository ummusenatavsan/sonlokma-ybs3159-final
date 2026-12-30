create function public.admin_student_review_queue(max_rows integer default 25)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not sonlokma_private.is_admin() then
    raise exception using errcode = '42501', message = 'admin_mfa_required';
  end if;

  return coalesce((
    select jsonb_agg(to_jsonb(entry) order by entry.created_at, entry.id)
    from (
      select r.id, r.created_at, p.display_name, s.institution_name
      from public.verification_requests r
      join public.student_profiles s on s.profile_id = r.student_id
      join public.profiles p on p.id = s.profile_id
      where r.student_status = 'pending' and r.document_scan_status = 'clean'
      order by r.created_at, r.id
      limit least(greatest(max_rows, 1), 100)
    ) entry
  ), '[]'::jsonb);
end;
$$;

create function public.admin_student_review_detail(request_uuid uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not sonlokma_private.is_admin() then
    raise exception using errcode = '42501', message = 'admin_mfa_required';
  end if;

  return (
    select jsonb_build_object('id', r.id, 'display_name', p.display_name,
      'institution_name', s.institution_name, 'school_email',
      case when sonlokma_private.has_confirmed_student_email(u.id, s.institution_name) then u.email end,
      'created_at', r.created_at, 'student_status', r.student_status)
    from public.verification_requests r
    join public.student_profiles s on s.profile_id = r.student_id
    join public.profiles p on p.id = s.profile_id
    join auth.users u on u.id = s.profile_id
    where r.id = request_uuid and r.student_status = 'pending' and r.document_scan_status = 'clean'
  );
end;
$$;

create function public.admin_student_review_document(request_uuid uuid)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  object_name text;
begin
  if not sonlokma_private.is_admin() then
    raise exception using errcode = '42501', message = 'admin_mfa_required';
  end if;

  select r.document_path into object_name from public.verification_requests r
  where r.id = request_uuid and r.student_id is not null
    and r.student_status = 'pending' and r.document_scan_status = 'clean';
  if object_name is not null then
    insert into public.audit_logs (actor_id, action, entity_type, entity_id)
    values (auth.uid(), 'verification_document_access_requested', 'verification_requests', request_uuid);
  end if;
  return object_name;
end;
$$;

revoke all on function public.admin_student_review_queue(integer), public.admin_student_review_detail(uuid),
  public.admin_student_review_document(uuid) from public, anon, authenticated, service_role;
grant execute on function public.admin_student_review_queue(integer), public.admin_student_review_detail(uuid),
  public.admin_student_review_document(uuid) to authenticated;
