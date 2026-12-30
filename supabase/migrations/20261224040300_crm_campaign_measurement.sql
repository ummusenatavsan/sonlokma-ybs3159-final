-- Ayrı maliyet ve artımsallık tanımları. Kaynak arşiv bunları içermez.
begin;
alter table crm.campaign_costs add column cost_kind text
  check (cost_kind in ('advertising','other'));
create table crm.campaign_effect_studies (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references crm.campaigns(id) on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  method text not null,
  evidence_ref text not null,
  incremental_revenue_kurus bigint not null,
  incremental_variable_cost_kurus bigint not null,
  verified_at timestamptz,
  unique (campaign_id, starts_at, ends_at, method),
  check (ends_at > starts_at)
);
create index campaign_effect_studies_campaign_id_ix on crm.campaign_effect_studies(campaign_id);
alter table crm.campaign_effect_studies enable row level security;
revoke all on crm.campaign_effect_studies from public;
do $$begin
  if exists (select from pg_roles where rolname='anon') then
    execute 'revoke all on crm.campaign_effect_studies from anon';
  end if;
  if exists (select from pg_roles where rolname='authenticated') then
    execute 'revoke all on crm.campaign_effect_studies from authenticated';
  end if;
end $$;
commit;
