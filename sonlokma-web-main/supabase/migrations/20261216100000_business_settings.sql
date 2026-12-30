-- Yalnızca hesap sahibinin özel profil ayarları. Satış aralıkları ve katalog ayrı kalır.
create table sonlokma_private.business_settings (
  shop uuid primary key references public.business_profiles(id) on delete cascade,
  revision int not null default 1,
  phone text not null check(phone='' or phone ~ '^(0|[+]90)?[1-9][0-9]{9}$'),
  address text not null check(char_length(btrim(address)) between 1 and 400),
  logo text check(char_length(logo)<=90000 and logo ~ '^data:image/webp;base64,UklGR[A-Za-z0-9+/]+=*$'),
  unread_first boolean not null
);
alter table sonlokma_private.business_settings enable row level security;
revoke all on sonlokma_private.business_settings from public,anon,authenticated,service_role;

create function public.business_settings_v1(business uuid, changes jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid(); current_revision int; contact text; approved boolean;
begin
  select b.verification_status='approved' into approved from public.business_profiles b
    join auth.users u on u.id=b.owner_id
    where b.id=business and b.owner_id=actor and not b.is_demo and not u.is_anonymous
    for share of b;
  if not found or (changes is not null and not approved) then
    raise exception using errcode='42501', message='restricted';
  end if;
  if changes is not null then
    if jsonb_typeof(changes)<>'object' or not (changes ?& array['revision','contact','phone','address','logo','unread'])
      or changes-array['revision','contact','phone','address','logo','unread']::text[]<>'{}'
      or jsonb_typeof(changes->'unread')<>'boolean' or jsonb_typeof(changes->'contact')<>'string'
      or jsonb_typeof(changes->'phone')<>'string' or jsonb_typeof(changes->'address')<>'string' then
      return '{"status":"invalid"}';
    end if;
    contact:=btrim(changes->>'contact');
    if char_length(contact) not between 1 and 120 or contact ~ '[[:cntrl:]]' then return '{"status":"invalid"}'; end if;
    perform pg_advisory_xact_lock(hashtextextended(business::text,482));
    select revision into current_revision from sonlokma_private.business_settings where shop=business;
    if coalesce(current_revision,0) is distinct from (changes->>'revision')::int then return '{"status":"conflict"}'; end if;
    insert into sonlokma_private.business_settings as s(shop,phone,address,logo,unread_first)
    values(business,changes->>'phone',btrim(changes->>'address',E' \t\r\n'),changes->>'logo',(changes->>'unread')::boolean)
    on conflict(shop) do update set revision=s.revision+1,phone=excluded.phone,
      address=excluded.address,logo=excluded.logo,unread_first=excluded.unread_first;
    update public.profiles set display_name=contact where id=actor and role='business';
  end if;
  return (select jsonb_build_object('status','ok','editable',approved,'revision',coalesce(s.revision,0),
    'catalogId',k.catalog_id,'contact',p.display_name,'phone',s.phone,'address',s.address,
    'logo',s.logo,'unread',coalesce(s.unread_first,false))
    from public.profiles p left join sonlokma_private.business_settings s on s.shop=business
    left join sonlokma_private.package_shop_keys k on k.shop=business where p.id=actor);
exception when check_violation or not_null_violation or data_exception then return '{"status":"invalid"}';
end $$;
revoke all on function public.business_settings_v1(uuid,jsonb) from public,anon,service_role;
grant execute on function public.business_settings_v1(uuid,jsonb) to authenticated;
