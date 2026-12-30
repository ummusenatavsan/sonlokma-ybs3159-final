-- İşletmenin onayladığı paketler ve yalnızca müşteriye gösterilecek görsel.
create sequence sonlokma_private.offer_number start 1000000;
create table sonlokma_private.offer_details(
 product uuid primary key references public.products(id) on delete cascade,
 request_id uuid unique not null,
 photo bytea
);
alter table sonlokma_private.offer_details enable row level security;
revoke all on sonlokma_private.offer_details from public,anon,authenticated;

create function public.publish_offers_v1(drafts jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare shop record; item jsonb; pid uuid; sku text; photo bytea; starts timestamptz; ends timestamptz;
  items text[]; ids text[] := '{}'; req uuid;
begin
 select b.id,b.category_id into shop from public.business_profiles b
 join sonlokma_private.package_shop_keys k on k.shop=b.id
 join auth.users u on u.id=b.owner_id
 where b.owner_id=auth.uid() and not u.is_anonymous and not b.is_demo
   and b.verification_status='approved' and b.category_id is not null for update of b;
 if not found then return '{"status":"restricted"}'; end if;
 if jsonb_typeof(drafts) is distinct from 'array' or jsonb_array_length(drafts) not between 1 and 30
   then return '{"status":"invalid"}'; end if;
 for item in select value from jsonb_array_elements(drafts) loop
   req := (item->>'requestId')::uuid;
   select k.catalog_id into sku from sonlokma_private.offer_details d
     join public.products p on p.id=d.product join sonlokma_private.package_product_keys k on k.product=p.id
     where d.request_id=req and p.business_id=shop.id;
   if found then ids:=array_append(ids,sku); continue; end if;
   starts:=(item->>'start')::timestamptz;
   ends:=(item->>'end')::timestamptz;
   items:=array(select jsonb_array_elements_text(item->'ingredients'));
   photo:=decode(item->>'photo','base64');
   if (item->'confirmed') is distinct from 'true'::jsonb
      or nullif(btrim(item->>'allergens'),'') is null or length(item->>'allergens')>4000
      or item->>'allergens' ~* 'alerjensiz|alerjen\s+(yok|içermez)|çapraz temas\s+yok'
      or (item->>'count')::int not between 1 and 30000
      or starts is null or ends is null or ends<=greatest(starts,clock_timestamp()) or ends-starts>interval '24 hours'
      or cardinality(items) not between 1 and 30 or exists(select from unnest(items) x where nullif(btrim(x),'') is null or length(x)>150)
      or (photo is not null and (octet_length(photo)>524288 or substring(photo from 1 for 3)<>decode('ffd8ff','hex')))
   then raise exception 'invalid_offer'; end if;
   insert into public.products(business_id,category_id,name,short_description,description,ingredients,
     unit_price_kurus,image_alt,allergen_note,is_published)
   values(shop.id,shop.category_id,item->>'name',left(item->>'description',300),item->>'description',items,
     (item->>'price')::int,item->>'name',item->>'allergens',true) returning id into pid;
   insert into public.inventory(product_id,pickup_starts_at,pickup_ends_at,stock_total)
     values(pid,starts,ends,(item->>'count')::int);
   sku:='P'||nextval('sonlokma_private.offer_number')::text;
   insert into sonlokma_private.package_product_keys(product,catalog_id) values(pid,sku);
   insert into sonlokma_private.offer_details values(pid,req,photo);
   insert into sonlokma_private.donation_test_slots(inventory_id,catalog_product)
     select id,sku from public.inventory where product_id=pid;
   ids:=array_append(ids,sku);
 end loop;
 return jsonb_build_object('status','published','ids',ids);
end $$;
revoke all on function public.publish_offers_v1(jsonb) from public,anon;
grant execute on function public.publish_offers_v1(jsonb) to authenticated;

create or replace function public.published_catalog_v1() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
    'id',pk.catalog_id,'isletmeId',sk.catalog_id,'ad',p.name,
    'kategori',case c.slug when 'firin' then 'Fırın Paketleri' when 'tatli' then 'Tatlı Paketleri' when 'ogun' then 'Öğün Paketleri' else c.name end,
    'kisaAciklama',p.short_description,'uzunAciklama',p.description,
    'icerikler',p.ingredients,'olasiAlerjenler',p.allergen_note,
    'gorsel',p.image_path,'alt',p.image_alt,'fiyat',p.unit_price_kurus::numeric / 100
  ) || case when d.product is null then '{}'::jsonb else jsonb_build_object(
    'teslimAraligi',jsonb_build_object('baslangic',i.pickup_starts_at,'bitis',i.pickup_ends_at),
    'photo',replace(encode(d.photo,'base64'),chr(10),'')
  ) end order by pk.catalog_id),'[]'::jsonb)
  from jsonb_each_text(public.available_packages_v1()) a
  join sonlokma_private.package_product_keys pk on pk.catalog_id=a.key
  join public.products p on p.id=pk.product
  join sonlokma_private.package_shop_keys sk on sk.shop=p.business_id and sk.catalog_id=a.value
  join public.categories c on c.id=p.category_id
  left join sonlokma_private.offer_details d on d.product=p.id
  left join lateral (select pickup_starts_at,pickup_ends_at from public.inventory
    where product_id=d.product and pickup_ends_at>=statement_timestamp() and stock_total>stock_reserved
    order by pickup_starts_at limit 1) i on true
  where p.is_published and not p.is_demo and sonlokma_private.is_approved_business(p.business_id)
$$;

-- Gönüllü sepetine eklenebilen yeni paketlerin tutarı da sunucudan alınır.
create function public.donation_product_v1(sku text) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',pk.catalog_id,'isletmeId',sk.catalog_id,
   'ad',p.name,'fiyat',p.unit_price_kurus::numeric/100)
 from sonlokma_private.package_product_keys pk
 join public.products p on p.id=pk.product
 join sonlokma_private.offer_details d on d.product=p.id
 join sonlokma_private.package_shop_keys sk on sk.shop=p.business_id
 where pk.catalog_id=sku and p.is_published and not p.is_demo
 and sonlokma_private.is_approved_business(p.business_id)
$$;
revoke all on function public.donation_product_v1(text) from public,anon,authenticated;
grant execute on function public.donation_product_v1(text) to service_role;
