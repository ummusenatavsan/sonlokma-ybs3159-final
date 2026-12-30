create function sonlokma_private.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

create function sonlokma_private.is_approved_business(business_uuid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.business_profiles
    where id = business_uuid and not is_demo and verification_status = 'approved'
  );
$$;

revoke all on function sonlokma_private.is_admin() from public, anon, authenticated;
revoke all on function sonlokma_private.is_approved_business(uuid) from public, anon, authenticated;
grant usage on schema sonlokma_private to anon, authenticated;
grant execute on function sonlokma_private.is_admin() to authenticated;
grant execute on function sonlokma_private.is_approved_business(uuid) to anon, authenticated;

grant select on public.categories, public.products, public.product_allergens to anon, authenticated;
grant select on public.profiles, public.student_profiles, public.business_profiles,
  public.verification_requests, public.inventory, public.notifications, public.audit_logs
to authenticated;
grant select, insert, update, delete on
  public.profiles, public.student_profiles, public.business_profiles,
  public.verification_requests, public.categories, public.products,
  public.product_allergens, public.inventory, public.notifications to service_role;
grant select, insert on public.audit_logs to service_role;

create policy profiles_read on public.profiles for select to authenticated
using (id = (select auth.uid()) or (select sonlokma_private.is_admin()));

create policy student_profiles_read on public.student_profiles for select to authenticated
using (profile_id = (select auth.uid()) or (select sonlokma_private.is_admin()));

create policy business_profiles_read on public.business_profiles for select to authenticated
using (owner_id = (select auth.uid()) or (select sonlokma_private.is_admin()));

create policy verification_read on public.verification_requests for select to authenticated
using (
  student_id = (select auth.uid())
  or exists (
    select 1 from public.business_profiles business
    where business.id = business_id and business.owner_id = (select auth.uid())
  )
  or (select sonlokma_private.is_admin())
);

create policy categories_read on public.categories for select to anon, authenticated
using (true);

create policy products_public_read on public.products for select to anon, authenticated
using (is_published and not is_demo and sonlokma_private.is_approved_business(business_id));

create policy products_owner_read on public.products for select to authenticated
using (
  exists (
    select 1 from public.business_profiles business
    where business.id = business_id and business.owner_id = (select auth.uid())
  )
  or (select sonlokma_private.is_admin())
);

-- Ürün RLS'i alerjen kaydının da görünür olup olmadığını belirler.
create policy allergens_read on public.product_allergens for select to anon, authenticated
using (exists (select 1 from public.products product where product.id = product_id));

create policy inventory_read on public.inventory for select to authenticated
using (
  exists (
    select 1 from public.products product
    join public.business_profiles business on business.id = product.business_id
    where product.id = product_id and business.owner_id = (select auth.uid())
  )
  or (select sonlokma_private.is_admin())
);

create policy notifications_read on public.notifications for select to authenticated
using (recipient_id = (select auth.uid()));

create policy audit_logs_read on public.audit_logs for select to authenticated
using ((select sonlokma_private.is_admin()));
