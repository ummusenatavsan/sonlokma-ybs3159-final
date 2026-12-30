
begin;

-- Only reviewed cross-references are written here. The website remains the catalog owner.
create table crm.website_identity_links (
  entity text not null check(entity in ('business','product','category','student')),
  website_id uuid not null,
  business_id uuid references crm.businesses(id) on delete restrict,
  package_id uuid references crm.packages(id) on delete restrict,
  student_id uuid references crm.students(id) on delete restrict,
  category text check(category is null or btrim(category)<>''),
  evidence text not null check(length(btrim(evidence)) between 3 and 240),
  reviewed_at timestamptz not null default now(),
  primary key(entity,website_id),
  unique(business_id),
  unique(package_id),
  unique(student_id),
  unique(category),
  check(num_nonnulls(business_id,package_id,student_id,category)=1),
  check(case entity when 'business' then business_id is not null when 'product' then package_id is not null
    when 'category' then category is not null when 'student' then student_id is not null else false end)
);
alter table crm.website_identity_links enable row level security;
revoke all on crm.website_identity_links from public,anon,authenticated;

-- Read public identity keys during registration without adding an FK or an event hook
-- on the website schema. Runtime CRM reads never use this table as an access grant.
create function crm.check_website_identity_link() returns trigger
language plpgsql set search_path=''
as $$
declare found_id uuid; web_business uuid; web_category uuid; local_business uuid; local_category text;
begin
  if new.entity='business' then
    execute 'select id from public.business_profiles where id=$1' into found_id using new.website_id;
  elsif new.entity='category' then
    execute 'select id from public.categories where id=$1' into found_id using new.website_id;
    if not exists(select 1 from crm.packages where category=new.category) then
      raise exception using errcode='23514',message='Unknown CRM category';
    end if;
  elsif new.entity='student' then
    execute 'select profile_id from public.student_profiles where profile_id=$1' into found_id using new.website_id;
    if not exists(select 1 from crm.students where id=new.student_id and auth_user_id=new.website_id) then
      raise exception using errcode='23514',message='The existing CRM Auth link must be independently established';
    end if;
  else
    execute 'select id,business_id,category_id from public.products where id=$1'
      into found_id,web_business,web_category using new.website_id;
    select business_id,category into local_business,local_category from crm.packages where id=new.package_id;
    if not exists(select 1 from crm.website_identity_links
      where entity='business' and website_id=web_business and business_id=local_business)
      or not exists(select 1 from crm.website_identity_links
      where entity='category' and website_id=web_category and category=local_category) then
      raise exception using errcode='23514',message='Product has no matching business and category';
    end if;
  end if;
  if found_id is null then raise exception using errcode='23503',message='Website record not found'; end if;
  return new;
end $$;
revoke execute on function crm.check_website_identity_link() from public,anon,authenticated;
create trigger check_website_identity_link before insert or update on crm.website_identity_links
  for each row execute function crm.check_website_identity_link();

commit;
