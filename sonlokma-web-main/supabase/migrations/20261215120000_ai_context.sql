-- Yalnızca izinli kaynaktan üretilmiş konu sayıları. Ham yorum veya yazar saklanmaz.
create table sonlokma_private.ai_review_topics (
  business_id uuid references public.business_profiles(id) on delete cascade,
  topic text check (topic in ('taste','value','pickup','packaging','service')),
  positive integer not null check (positive >= 0),
  negative integer not null check (negative >= 0),
  primary key (business_id, topic)
);
alter table sonlokma_private.ai_review_topics enable row level security;
revoke all on sonlokma_private.ai_review_topics from public, anon, authenticated;

-- Kullanıcı kimliği yalnızca doğrulanmış JWT'den gelir. Öğrenciye özel stoklar açılmaz.
create function public.ai_context_v1(task text, requested_units integer default 1,
  selected_slots uuid[] default null)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  member_role public.sonlokma_role;
  shop uuid;
  result jsonb;
begin
  select p.role into member_role from public.profiles p join auth.users u on u.id=p.id
    where p.id=actor and not u.is_anonymous;
  if member_role='student' and task in ('package-recommendation','support-analysis')
      and exists(select 1 from public.student_profiles where profile_id=actor) then
    if task='support-analysis' then return jsonb_build_object('role',member_role); end if;
    if requested_units is null or requested_units not between 1 and 20 or selected_slots is not null then
      raise exception using errcode='22023', message='invalid_filter';
    end if;
  elsif member_role='business' and task in ('package-generation','review-analysis') then
    select id into strict shop from public.business_profiles where owner_id=actor
      and verification_status='approved' and not is_demo;
    if task='review-analysis' then
      select coalesce(jsonb_agg(jsonb_build_object('topic',topic,'positive',positive,
        'negative',negative) order by topic),'[]') into result
      from sonlokma_private.ai_review_topics where business_id=shop and (positive>0 or negative>0);
      return jsonb_build_object('role',member_role,'topics',result);
    end if;
    if cardinality(selected_slots) > 20 then
      raise exception using errcode='22023', message='invalid_slots';
    end if;
  else
    raise exception using errcode='42501', message='access_denied';
  end if;

  select coalesce(jsonb_agg(row_to_json(candidate)),'[]') into result from (
    select i.id as "slotId", p.id as "productId", p.name, p.ingredients, c.slug as category,
      p.unit_price_kurus as "unitPriceKurus", i.pickup_starts_at as "startsAt",
      i.pickup_ends_at as "endsAt",
      case when shop is not null then i.stock_total-i.stock_reserved end as available,
      case when shop is not null or p.image_path like 'assets/image/urunler/%' then p.image_path end as image,
      b.name as "businessName", b.id as "businessId",
      case when shop is null then p.short_description end as "shortDescription",
      case when shop is null then p.description end as description,
      case when shop is not null then array(
        select a.label from public.product_allergens a where a.product_id=p.id order by a.label
      ) end as allergens,
      i.stock_total-i.stock_reserved >= requested_units as sufficient
    from public.inventory i join public.products p on p.id=i.product_id
    join public.business_profiles b on b.id=p.business_id
    join public.categories c on c.id=p.category_id
    where not p.is_demo and i.pickup_ends_at >= statement_timestamp()
      and ((shop is not null and p.business_id=shop and (selected_slots is null or i.id=any(selected_slots)))
        or (shop is null and i.stock_reserved<i.stock_total and p.is_published and sonlokma_private.is_approved_business(p.business_id)))
    order by i.pickup_starts_at, i.id
    limit 101
  ) candidate;
  if member_role='student' then
    return jsonb_build_object('role',member_role,'slots',result,'businessId',shop,'rights',public.package_rights_v1());
  end if;
  return jsonb_build_object('role',member_role,'slots',result,'businessId',shop);
exception when no_data_found or too_many_rows then
  raise exception using errcode='42501', message='access_denied';
end;
$$;
revoke all on function public.ai_context_v1(text,integer,uuid[]) from public,anon,authenticated,service_role;
grant execute on function public.ai_context_v1(text,integer,uuid[]) to authenticated;
