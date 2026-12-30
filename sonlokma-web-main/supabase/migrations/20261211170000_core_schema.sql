create schema sonlokma_private;
revoke all on schema sonlokma_private from public, anon, authenticated;

create type public.sonlokma_role as enum ('student', 'business', 'admin');
create type public.student_verification_status as enum
  ('not_submitted', 'pending', 'approved', 'rejected', 'resubmit_required');
create type public.business_verification_status as enum
  ('pending', 'approved', 'rejected', 'suspended');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.sonlokma_role not null,
  display_name text check (display_name is null or char_length(btrim(display_name)) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, role)
);

create table public.student_profiles (
  profile_id uuid primary key,
  role public.sonlokma_role generated always as ('student'::public.sonlokma_role) stored,
  institution_name text check (institution_name is null or char_length(btrim(institution_name)) between 1 and 180),
  verification_status public.student_verification_status not null default 'not_submitted',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (profile_id, role) references public.profiles(id, role) on delete cascade
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null unique check (char_length(btrim(name)) between 1 and 80),
  created_at timestamptz not null default now()
);

create table public.business_profiles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid,
  role public.sonlokma_role generated always as ('business'::public.sonlokma_role) stored,
  category_id uuid references public.categories(id) on delete restrict,
  name text not null check (char_length(btrim(name)) between 1 and 180),
  verification_status public.business_verification_status not null default 'pending',
  is_demo boolean not null default false,
  fixture_code text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (owner_id, role) references public.profiles(id, role) on delete cascade,
  check (
    (is_demo and owner_id is null and fixture_code is not null and verification_status = 'pending')
    or (not is_demo and owner_id is not null and fixture_code is null)
  ),
  unique (id, is_demo)
);

create table public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references public.student_profiles(profile_id) on delete restrict,
  business_id uuid references public.business_profiles(id) on delete restrict,
  student_status public.student_verification_status,
  business_status public.business_verification_status,
  document_path text unique,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (student_id is not null and business_id is null and student_status is not null
      and student_status <> 'not_submitted' and business_status is null
      and (document_path is null or document_path = student_id::text || '/' || id::text || '.pdf'))
    or (student_id is null and business_id is not null and student_status is null
      and business_status is not null and document_path is null)
  ),
  check (reviewed_by is null or reviewed_at is not null),
  check (
    (reviewed_at is null) = (coalesce(student_status::text, business_status::text) = 'pending')
  )
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  category_id uuid not null references public.categories(id) on delete restrict,
  name text not null check (char_length(btrim(name)) between 1 and 160),
  short_description text not null check (char_length(btrim(short_description)) between 1 and 300),
  description text not null check (char_length(btrim(description)) between 1 and 4000),
  ingredients text[] not null default '{}',
  unit_price_kurus integer not null check (unit_price_kurus >= 0),
  image_path text,
  image_alt text,
  allergen_note text,
  is_published boolean not null default false,
  is_demo boolean not null default false,
  fixture_code text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (business_id, is_demo) references public.business_profiles(id, is_demo) on delete restrict,
  check ((is_demo and fixture_code is not null and not is_published)
    or (not is_demo and fixture_code is null))
);

create table public.product_allergens (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 500),
  disclosure_status text not null default 'possible' check (disclosure_status in ('possible', 'confirmed')),
  created_at timestamptz not null default now(),
  unique (product_id, label)
);

create table public.inventory (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete restrict,
  pickup_starts_at timestamptz not null,
  pickup_ends_at timestamptz not null,
  stock_total integer not null check (stock_total >= 0),
  stock_reserved integer not null default 0 check (stock_reserved between 0 and stock_total),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (pickup_ends_at > pickup_starts_at),
  unique (product_id, pickup_starts_at, pickup_ends_at)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  event_type text not null check (event_type ~ '^[a-z][a-z0-9_]{1,79}$'),
  event_key text not null check (char_length(event_key) between 1 and 160),
  title text not null check (char_length(btrim(title)) between 1 and 180),
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (recipient_id, event_key),
  check (read_at is null or read_at >= created_at)
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null check (action ~ '^[a-z][a-z0-9_]{1,79}$'),
  entity_type text not null check (entity_type ~ '^[a-z][a-z0-9_]{1,79}$'),
  entity_id uuid,
  created_at timestamptz not null default now()
);

revoke all on table
  public.profiles, public.student_profiles, public.business_profiles,
  public.verification_requests, public.categories, public.products,
  public.product_allergens, public.inventory, public.notifications, public.audit_logs
from public, anon, authenticated, service_role;

alter table public.profiles enable row level security;
alter table public.student_profiles enable row level security;
alter table public.business_profiles enable row level security;
alter table public.verification_requests enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_allergens enable row level security;
alter table public.inventory enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

create index businesses_owner_idx on public.business_profiles(owner_id);
create index businesses_category_idx on public.business_profiles(category_id);
create index products_business_idx on public.products(business_id);
create index products_category_price_live_idx on public.products(category_id, unit_price_kurus)
  where is_published and not is_demo;
create index products_category_idx on public.products(category_id);
create index verification_student_history_idx on public.verification_requests(student_id, created_at desc);
create index verification_business_history_idx on public.verification_requests(business_id, created_at desc);
create index verification_reviewer_idx on public.verification_requests(reviewed_by);
create unique index verification_one_pending_student_idx on public.verification_requests(student_id)
  where student_status = 'pending';
create unique index verification_one_pending_business_idx on public.verification_requests(business_id)
  where business_status = 'pending';
create index inventory_pickup_idx on public.inventory(pickup_starts_at, pickup_ends_at)
  where stock_reserved < stock_total;
create index notifications_recipient_history_idx on public.notifications(recipient_id, created_at desc);
create index audit_logs_actor_idx on public.audit_logs(actor_id);
create index audit_logs_entity_history_idx on public.audit_logs(entity_type, entity_id, created_at desc);

create function sonlokma_private.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function sonlokma_private.touch_updated_at() from public;

create trigger profiles_updated_at before update on public.profiles
for each row execute function sonlokma_private.touch_updated_at();
create trigger students_updated_at before update on public.student_profiles
for each row execute function sonlokma_private.touch_updated_at();
create trigger businesses_updated_at before update on public.business_profiles
for each row execute function sonlokma_private.touch_updated_at();
create trigger verification_updated_at before update on public.verification_requests
for each row execute function sonlokma_private.touch_updated_at();
create trigger products_updated_at before update on public.products
for each row execute function sonlokma_private.touch_updated_at();
create trigger inventory_updated_at before update on public.inventory
for each row execute function sonlokma_private.touch_updated_at();
