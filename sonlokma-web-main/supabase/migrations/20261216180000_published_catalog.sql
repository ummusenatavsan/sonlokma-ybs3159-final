-- Yalnızca satışa açık katalog kayıtlarının müşteriye gösterilen alanları.
create or replace function public.published_catalog_v1() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',pk.catalog_id,'isletmeId',sk.catalog_id,'ad',p.name,'kategori',c.name,
    'kisaAciklama',p.short_description,'uzunAciklama',p.description,
    'icerikler',p.ingredients,'olasiAlerjenler',p.allergen_note,
    'gorsel',p.image_path,'alt',p.image_alt,'fiyat',p.unit_price_kurus::numeric / 100
  ) order by pk.catalog_id),'[]'::jsonb)
  from jsonb_each_text(public.available_packages_v1()) a
  join sonlokma_private.package_product_keys pk on pk.catalog_id=a.key
  join public.products p on p.id=pk.product
  join sonlokma_private.package_shop_keys sk on sk.shop=p.business_id and sk.catalog_id=a.value
  join public.categories c on c.id=p.category_id
  where p.is_published and not p.is_demo and sonlokma_private.is_approved_business(p.business_id)
$$;
revoke all on function public.published_catalog_v1() from public;
grant execute on function public.published_catalog_v1() to anon,authenticated;
